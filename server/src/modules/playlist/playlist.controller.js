import mongoose from 'mongoose';
import { Playlist, PlaylistItem, Track, User, Vote } from '../../models/index.js';
import { ApiError } from '../../utils/http.js';
import { keyBetween, nextPositions } from '../../utils/fractionalIndex.js';
import { coverFor } from '../../utils/cover.js';
import { decorateTracks, TRACK_LIST_FIELDS } from '../../services/track.service.js';
import { getPlaylistForUser, logAction, recountPlaylist } from '../../services/playlist.service.js';
import { evaluateSmartRules } from '../../services/smartPlaylist.service.js';
import { emitPlaylistChanged } from '../../sockets/realtime.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* ───────────────────────── Playlist CRUD ───────────────────────── */
export async function createPlaylist(req, res) {
  const { name, description = '', folderId = null, isCollaborative = false, visibility = 'private', trackIds = [] } = req.body;
  const [position] = await nextPositions(Playlist, { ownerId: req.user.id, folderId });
  const playlist = await Playlist.create({
    ownerId: req.user.id,
    ownerName: req.user.username,
    name,
    description,
    folderId,
    isCollaborative,
    visibility,
    position,
    cover: coverFor(`${name}-${Date.now()}`),
  });
  if (trackIds.length) {
    const positions = await nextPositions(PlaylistItem, { playlistId: playlist._id }, trackIds.length);
    await PlaylistItem.insertMany(
      trackIds.map((trackId, i) => ({
        playlistId: playlist._id,
        trackId,
        addedBy: req.user.id,
        addedByName: req.user.username,
        position: positions[i],
      }))
    );
    await recountPlaylist(playlist._id);
  }
  res.status(201).json({ playlist: await Playlist.findById(playlist._id).lean() });
}

export async function createSmartPlaylist(req, res) {
  const { name, description = '', smartRules, folderId = null } = req.body;
  const [position] = await nextPositions(Playlist, { ownerId: req.user.id, folderId });
  const tracks = await evaluateSmartRules(smartRules, req.user.id);
  const playlist = await Playlist.create({
    ownerId: req.user.id,
    ownerName: req.user.username,
    name,
    description,
    folderId,
    position,
    type: 'smart',
    smartRules,
    cover: coverFor(`smart-${name}`, 'sparkles'),
    trackCount: tracks.length,
    totalDurationMs: tracks.reduce((s, t) => s + (t.durationMs || 0), 0),
  });
  res.status(201).json({ playlist });
}

export async function previewSmart(req, res) {
  const tracks = await evaluateSmartRules(req.body.smartRules, req.user.id);
  res.json({ tracks: await decorateTracks(req.user.id, tracks) });
}

export async function getPlaylist(req, res) {
  const { playlist, isOwner, canWrite } = await getPlaylistForUser(req.params.id, req.user.id);
  res.json({ playlist: playlist.toObject(), isOwner, canWrite: canWrite && playlist.type !== 'smart' });
}

export async function updatePlaylist(req, res) {
  const { playlist, isOwner } = await getPlaylistForUser(req.params.id, req.user.id);
  if (!isOwner) throw ApiError.forbidden('Only the owner can change playlist details');
  const { prevPosition, nextPosition, smartRules, ...rest } = req.body;
  Object.assign(playlist, rest);
  if (prevPosition !== undefined || nextPosition !== undefined) {
    playlist.position = keyBetween(prevPosition ?? null, nextPosition ?? null);
  } else if (rest.folderId !== undefined) {
    [playlist.position] = await nextPositions(Playlist, { ownerId: req.user.id, folderId: rest.folderId });
  }
  if (smartRules && playlist.type === 'smart') {
    playlist.smartRules = smartRules;
    const tracks = await evaluateSmartRules(smartRules, req.user.id);
    playlist.trackCount = tracks.length;
    playlist.totalDurationMs = tracks.reduce((s, t) => s + (t.durationMs || 0), 0);
  }
  playlist.version += 1;
  await playlist.save();
  emitPlaylistChanged(playlist, req.user.id);
  res.json({ playlist });
}

export async function deletePlaylist(req, res) {
  const { playlist, isOwner } = await getPlaylistForUser(req.params.id, req.user.id);
  if (!isOwner) throw ApiError.forbidden('Only the owner can delete this playlist');
  playlist.deletedAt = new Date();
  await playlist.save();
  const action = await logAction(req.user.id, 'DELETE_PLAYLIST', {
    targetId: playlist._id,
    summary: `Deleted “${playlist.name}”`,
    payload: { playlistId: playlist._id },
  });
  res.json({ ok: true, actionId: action._id, summary: action.summary });
}

/* ───────────────────────── Items ───────────────────────── */
export async function getItems(req, res) {
  const { playlist } = await getPlaylistForUser(req.params.id, req.user.id);

  if (playlist.type === 'smart') {
    const tracks = await decorateTracks(req.user.id, await evaluateSmartRules(playlist.smartRules, req.user.id));
    return res.json({
      items: tracks.map((t) => ({ _id: `smart-${t._id}`, track: t, readOnly: true })),
      version: playlist.version,
    });
  }

  const items = await PlaylistItem.find({ playlistId: playlist._id, deletedAt: null }).sort({ position: 1 }).lean();
  const tracks = await Track.find({ _id: { $in: items.map((i) => i.trackId) } }).select(TRACK_LIST_FIELDS).lean();
  const decorated = await decorateTracks(req.user.id, tracks);
  const tmap = new Map(decorated.map((t) => [String(t._id), t]));
  let myVotes = new Map();
  if (playlist.isCollaborative) {
    const votes = await Vote.find({ userId: req.user.id, playlistItemId: { $in: items.map((i) => i._id) } }).lean();
    myVotes = new Map(votes.map((v) => [String(v.playlistItemId), v.value]));
  }
  res.json({
    items: items
      .filter((i) => tmap.has(String(i.trackId)))
      .map((i) => ({ ...i, track: tmap.get(String(i.trackId)), myVote: myVotes.get(String(i._id)) || 0 })),
    version: playlist.version,
  });
}

/** Finds exact duplicates (same track) and possible duplicates (same ISRC → other version). */
async function findIncomingDuplicates(playlistId, trackIds) {
  const existing = await PlaylistItem.find({ playlistId, deletedAt: null }).select('trackId').lean();
  const existingIds = new Set(existing.map((e) => String(e.trackId)));
  const [existingTracks, incoming] = await Promise.all([
    Track.find({ _id: { $in: [...existingIds] } }).select('isrc title').lean(),
    Track.find({ _id: { $in: trackIds } }).select('title artistNames isrc versionLabel cover').lean(),
  ]);
  const isrcMap = new Map(existingTracks.filter((t) => t.isrc).map((t) => [t.isrc, t]));
  const seen = new Set();
  const duplicates = [];
  for (const t of incoming) {
    const id = String(t._id);
    if (existingIds.has(id) || seen.has(id)) duplicates.push({ trackId: id, title: t.title, artistNames: t.artistNames, cover: t.cover, kind: 'exact' });
    else if (t.isrc && isrcMap.has(t.isrc))
      duplicates.push({
        trackId: id,
        title: t.title,
        artistNames: t.artistNames,
        cover: t.cover,
        kind: 'version',
        matches: isrcMap.get(t.isrc).title,
        versionLabel: t.versionLabel,
      });
    seen.add(id);
  }
  return duplicates;
}

export async function addItems(req, res) {
  const { playlist } = await getPlaylistForUser(req.params.id, req.user.id, { write: true });
  const { trackIds, onDuplicate } = req.body;
  const duplicates = await findIncomingDuplicates(playlist._id, trackIds);

  if (duplicates.length && !onDuplicate) {
    throw ApiError.conflict('Some songs are already in this playlist', { duplicates, playlistName: playlist.name });
  }
  const dupIds = new Set(duplicates.map((d) => d.trackId));
  const unique = [...new Set(trackIds)];
  const toAdd = onDuplicate === 'skip' ? unique.filter((id) => !dupIds.has(id)) : trackIds;
  if (!toAdd.length) return res.json({ added: 0, skipped: duplicates.length });

  const positions = await nextPositions(PlaylistItem, { playlistId: playlist._id }, toAdd.length);
  const created = await PlaylistItem.insertMany(
    toAdd.map((trackId, i) => ({
      playlistId: playlist._id,
      trackId,
      addedBy: req.user.id,
      addedByName: req.user.username,
      position: positions[i],
    }))
  );
  await recountPlaylist(playlist._id);
  const action = await logAction(req.user.id, 'ADD_ITEMS', {
    targetId: playlist._id,
    summary: `Added ${plural(created.length, 'song')} to “${playlist.name}”`,
    payload: { toPlaylistId: playlist._id, createdItemIds: created.map((c) => c._id) },
  });
  emitPlaylistChanged(playlist, req.user.id);
  res.status(201).json({ added: created.length, skipped: trackIds.length - toAdd.length, actionId: action._id, summary: action.summary });
}

export async function reorderItem(req, res) {
  const { playlist } = await getPlaylistForUser(req.params.id, req.user.id, { write: true });
  const { itemId, prevPosition, nextPosition } = req.body;
  const item = await PlaylistItem.findOne({ _id: itemId, playlistId: playlist._id, deletedAt: null });
  if (!item) throw ApiError.notFound('Item not found');
  let newPos;
  try {
    newPos = keyBetween(prevPosition ?? null, nextPosition ?? null);
  } catch {
    throw ApiError.conflict('Playlist changed — please refresh');
  }
  const oldPosition = item.position;
  item.position = newPos; // ONE write thanks to fractional indexing
  await item.save();
  await Playlist.updateOne({ _id: playlist._id }, { $inc: { version: 1 } });
  const action = await logAction(req.user.id, 'REORDER', {
    targetId: playlist._id,
    summary: 'Moved 1 song',
    payload: { playlistId: playlist._id, itemId: item._id, oldPosition },
  });
  emitPlaylistChanged(playlist, req.user.id);
  res.json({ ok: true, position: newPos, actionId: action._id });
}

export async function bulkItems(req, res) {
  const { op, itemIds, targetPlaylistId } = req.body;
  const { playlist } = await getPlaylistForUser(req.params.id, req.user.id, { write: op !== 'copy' });
  const items = await PlaylistItem.find({ _id: { $in: itemIds }, playlistId: playlist._id, deletedAt: null }).sort({ position: 1 });
  if (!items.length) throw ApiError.badRequest('No matching items');

  let target = null;
  if (op === 'move' || op === 'copy') {
    if (!targetPlaylistId) throw ApiError.badRequest('targetPlaylistId is required');
    if (String(targetPlaylistId) === String(playlist._id)) throw ApiError.badRequest('Choose a different playlist');
    ({ playlist: target } = await getPlaylistForUser(targetPlaylistId, req.user.id, { write: true }));
  }

  let created = [];
  if (target) {
    const positions = await nextPositions(PlaylistItem, { playlistId: target._id }, items.length);
    created = await PlaylistItem.insertMany(
      items.map((it, i) => ({
        playlistId: target._id,
        trackId: it.trackId,
        tagIds: it.tagIds,
        addedBy: req.user.id,
        addedByName: req.user.username,
        position: positions[i],
      }))
    );
  }
  if (op === 'remove' || op === 'move') {
    await PlaylistItem.updateMany({ _id: { $in: items.map((i) => i._id) } }, { $set: { deletedAt: new Date() } });
  }
  await Promise.all([recountPlaylist(playlist._id), target && recountPlaylist(target._id)]);

  const n = plural(items.length, 'song');
  const meta = {
    remove: { type: 'REMOVE_ITEMS', summary: `Removed ${n} from “${playlist.name}”`, payload: { playlistId: playlist._id, itemIds: items.map((i) => i._id) } },
    move: {
      type: 'MOVE_ITEMS',
      summary: `Moved ${n} to “${target?.name}”`,
      payload: { fromPlaylistId: playlist._id, toPlaylistId: target?._id, itemIds: items.map((i) => i._id), createdItemIds: created.map((c) => c._id) },
    },
    copy: { type: 'COPY_ITEMS', summary: `Copied ${n} to “${target?.name}”`, payload: { toPlaylistId: target?._id, createdItemIds: created.map((c) => c._id) } },
  }[op];
  const action = await logAction(req.user.id, meta.type, { targetId: playlist._id, summary: meta.summary, payload: meta.payload });
  emitPlaylistChanged(playlist, req.user.id);
  if (target) emitPlaylistChanged(target, req.user.id);
  res.json({ ok: true, count: items.length, actionId: action._id, summary: meta.summary });
}

export async function getDuplicates(req, res) {
  const { playlist } = await getPlaylistForUser(req.params.id, req.user.id);
  const items = await PlaylistItem.find({ playlistId: playlist._id, deletedAt: null }).sort({ position: 1 }).lean();
  const tracks = await Track.find({ _id: { $in: items.map((i) => i.trackId) } }).select('title artistNames isrc versionLabel cover durationMs').lean();
  const tmap = new Map(tracks.map((t) => [String(t._id), t]));
  const groups = new Map();
  for (const it of items) {
    const t = tmap.get(String(it.trackId));
    if (!t) continue;
    const key = t.isrc || String(t._id);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ itemId: it._id, addedAt: it.addedAt, addedByName: it.addedByName, track: t });
  }
  const dupGroups = [...groups.values()]
    .filter((g) => g.length > 1)
    .map((g) => ({
      kind: new Set(g.map((x) => String(x.track._id))).size === 1 ? 'exact' : 'version',
      items: g,
    }));
  res.json({ groups: dupGroups });
}

/** Removes given duplicate item ids in a single undoable action. */
export async function dedupe(req, res) {
  const { playlist } = await getPlaylistForUser(req.params.id, req.user.id, { write: true });
  const { itemIds } = req.body;
  const r = await PlaylistItem.updateMany({ _id: { $in: itemIds }, playlistId: playlist._id, deletedAt: null }, { $set: { deletedAt: new Date() } });
  await recountPlaylist(playlist._id);
  const action = await logAction(req.user.id, 'DEDUPE', {
    targetId: playlist._id,
    summary: `Cleaned ${plural(r.modifiedCount, 'duplicate')}`,
    payload: { playlistId: playlist._id, itemIds },
  });
  emitPlaylistChanged(playlist, req.user.id);
  res.json({ ok: true, removed: r.modifiedCount, actionId: action._id, summary: action.summary });
}

/* ───────────────────────── Collaboration ───────────────────────── */
export async function vote(req, res) {
  const { playlist } = await getPlaylistForUser(req.params.id, req.user.id);
  if (!playlist.isCollaborative) throw ApiError.badRequest('Voting is only available on collaborative playlists');
  const { value } = req.body;
  const itemId = new mongoose.Types.ObjectId(req.params.itemId);
  if (value === 0) await Vote.deleteOne({ playlistItemId: itemId, userId: req.user.id });
  else await Vote.updateOne({ playlistItemId: itemId, userId: req.user.id }, { $set: { value } }, { upsert: true });
  const [agg] = await Vote.aggregate([{ $match: { playlistItemId: itemId } }, { $group: { _id: null, score: { $sum: '$value' } } }]);
  const voteScore = agg?.score ?? 0;
  await PlaylistItem.updateOne({ _id: itemId }, { $set: { voteScore } });
  emitPlaylistChanged(playlist, req.user.id);
  res.json({ voteScore, myVote: value });
}

export async function addCollaborator(req, res) {
  const { playlist, isOwner } = await getPlaylistForUser(req.params.id, req.user.id);
  if (!isOwner) throw ApiError.forbidden('Only the owner can invite collaborators');
  const user = await User.findOne({ username: req.body.username.toLowerCase() }).lean();
  if (!user) throw ApiError.notFound('No user with that username');
  if (String(user._id) === String(req.user.id)) throw ApiError.badRequest('You already own this playlist');
  if (!playlist.collaborators.some((c) => String(c.userId) === String(user._id))) {
    playlist.collaborators.push({ userId: user._id, username: user.username, role: 'editor' });
  }
  playlist.isCollaborative = true;
  await playlist.save();
  emitPlaylistChanged(playlist, req.user.id);
  res.json({ playlist });
}

export async function removeCollaborator(req, res) {
  const { playlist, isOwner } = await getPlaylistForUser(req.params.id, req.user.id);
  const self = String(req.params.userId) === String(req.user.id);
  if (!isOwner && !self) throw ApiError.forbidden();
  playlist.collaborators = playlist.collaborators.filter((c) => String(c.userId) !== String(req.params.userId));
  await playlist.save();
  emitPlaylistChanged(playlist, req.user.id);
  res.json({ playlist });
}
