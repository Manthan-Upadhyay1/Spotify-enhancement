import mongoose from 'mongoose';
import { ActionLog, LibraryItem, Playlist, PlaylistItem, Track } from '../models/index.js';
import { ApiError } from '../utils/http.js';

/** Recomputes denormalized counters for a playlist. */
export async function recountPlaylist(playlistId) {
  const [agg] = await PlaylistItem.aggregate([
    { $match: { playlistId: new mongoose.Types.ObjectId(String(playlistId)), deletedAt: null } },
    { $lookup: { from: 'tracks', localField: 'trackId', foreignField: '_id', as: 't', pipeline: [{ $project: { durationMs: 1 } }] } },
    { $group: { _id: null, count: { $sum: 1 }, duration: { $sum: { $ifNull: [{ $first: '$t.durationMs' }, 0] } } } },
  ]);
  await Playlist.updateOne(
    { _id: playlistId },
    { $set: { trackCount: agg?.count ?? 0, totalDurationMs: agg?.duration ?? 0 }, $inc: { version: 1 } }
  );
}

export async function logAction(userId, actionType, { targetId, summary, payload }) {
  const log = await ActionLog.create({ userId, actionType, targetId, summary, payload });
  return log;
}

/** Reverses a previously logged action using its stored inverse payload. */
export async function undoAction(userId, actionId) {
  const log = await ActionLog.findOne({ _id: actionId, userId });
  if (!log) throw ApiError.notFound('Action not found or undo window expired');
  if (log.status === 'undone') throw ApiError.conflict('Action already undone');
  const p = log.payload || {};
  const touched = new Set();

  switch (log.actionType) {
    case 'REMOVE_ITEMS':
    case 'DEDUPE':
      await PlaylistItem.updateMany({ _id: { $in: p.itemIds } }, { $set: { deletedAt: null } });
      touched.add(String(p.playlistId));
      break;
    case 'MOVE_ITEMS':
      await PlaylistItem.updateMany({ _id: { $in: p.itemIds } }, { $set: { deletedAt: null } });
      await PlaylistItem.deleteMany({ _id: { $in: p.createdItemIds } });
      touched.add(String(p.fromPlaylistId));
      touched.add(String(p.toPlaylistId));
      break;
    case 'COPY_ITEMS':
    case 'ADD_ITEMS':
      await PlaylistItem.deleteMany({ _id: { $in: p.createdItemIds } });
      touched.add(String(p.toPlaylistId));
      break;
    case 'REORDER':
      await PlaylistItem.updateOne({ _id: p.itemId }, { $set: { position: p.oldPosition } });
      touched.add(String(p.playlistId));
      break;
    case 'DELETE_PLAYLIST':
      await Playlist.updateOne({ _id: p.playlistId, ownerId: userId }, { $set: { deletedAt: null } });
      break;
    case 'UNLIKE_TRACKS': {
      const docs = (p.items || []).map((i) => ({ ...i, userId }));
      if (docs.length) await LibraryItem.insertMany(docs, { ordered: false }).catch(() => {});
      break;
    }
    default:
      throw ApiError.badRequest('This action cannot be undone');
  }

  await Promise.all([...touched].map(recountPlaylist));
  log.status = 'undone';
  await log.save();
  return { actionType: log.actionType, playlistIds: [...touched] };
}

/** Helper for playlist access control. */
export async function getPlaylistForUser(playlistId, userId, { write = false } = {}) {
  const pl = await Playlist.findOne({ _id: playlistId, deletedAt: null });
  if (!pl) throw ApiError.notFound('Playlist not found');
  const isOwner = String(pl.ownerId) === String(userId);
  const collab = pl.collaborators.find((c) => String(c.userId) === String(userId));
  const canRead = isOwner || collab || pl.visibility === 'public';
  const canWrite = isOwner || (pl.isCollaborative && collab?.role === 'editor');
  if (!canRead) throw ApiError.forbidden('You do not have access to this playlist');
  if (write && !canWrite) throw ApiError.forbidden('You cannot edit this playlist');
  if (write && pl.type === 'smart') throw ApiError.badRequest('Smart playlists are generated from rules — edit the rules instead');
  return { playlist: pl, isOwner, canWrite };
}

export async function trackDurations(trackIds) {
  const tracks = await Track.find({ _id: { $in: trackIds } }).select('durationMs').lean();
  return new Map(tracks.map((t) => [String(t._id), t.durationMs]));
}
