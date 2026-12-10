import { Router } from 'express';
import { z } from 'zod';
import { Album, Artist, Folder, LibraryItem, Playlist, PlaylistItem, Tag, Track } from '../../models/index.js';
import { ApiError, asyncHandler } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { decorateTracks, TRACK_LIST_FIELDS } from '../../services/track.service.js';
import { logAction } from '../../services/playlist.service.js';
import { keyBetween, nextPositions } from '../../utils/fractionalIndex.js';

const router = Router();
router.use(requireAuth);

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const idList = z.array(objectId).min(1).max(500);

/* ───────────────────────── Sidebar library overview ───────────────────────── */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const [folders, playlists, savedAlbums, savedArtists, tags, likedCount] = await Promise.all([
      Folder.find({ ownerId: userId }).sort({ position: 1 }).lean(),
      Playlist.find({ deletedAt: null, $or: [{ ownerId: userId }, { 'collaborators.userId': userId }] })
        .select('-smartRules.rules')
        .sort({ position: 1 })
        .lean(),
      LibraryItem.find({ userId, itemType: 'album' }).sort({ savedAt: -1 }).lean(),
      LibraryItem.find({ userId, itemType: 'artist' }).sort({ savedAt: -1 }).lean(),
      Tag.find({ ownerId: userId }).sort({ name: 1 }).lean(),
      LibraryItem.countDocuments({ userId, itemType: 'track' }),
    ]);
    const [albums, artists] = await Promise.all([
      Album.find({ _id: { $in: savedAlbums.map((s) => s.itemId) } }).lean(),
      Artist.find({ _id: { $in: savedArtists.map((s) => s.itemId) } }).lean(),
    ]);
    // Collaborative playlists owned by others appear at root for the collaborator.
    const normalized = playlists.map((p) =>
      String(p.ownerId) === String(userId) ? p : { ...p, folderId: null, sharedWithMe: true }
    );
    res.json({ folders, playlists: normalized, albums, artists, tags, likedCount });
  })
);

/* ───────────────────────── Liked songs ───────────────────────── */
router.get(
  '/liked',
  asyncHandler(async (req, res) => {
    const filter = { userId: req.user.id, itemType: 'track' };
    if (req.query.tag) filter.tagIds = req.query.tag;
    const items = await LibraryItem.find(filter).sort({ savedAt: -1 }).lean();
    const tracks = await Track.find({ _id: { $in: items.map((i) => i.itemId) } }).select(TRACK_LIST_FIELDS).lean();
    const tmap = new Map(tracks.map((t) => [String(t._id), t]));
    const rows = items
      .filter((i) => tmap.has(String(i.itemId)))
      .map((i) => ({ ...tmap.get(String(i.itemId)), liked: true, libraryTagIds: i.tagIds, savedAt: i.savedAt }));
    res.json({ tracks: rows });
  })
);

router.put(
  '/tracks',
  validate({ body: z.object({ trackIds: idList }) }),
  asyncHandler(async (req, res) => {
    const ops = req.body.trackIds.map((id) => ({
      updateOne: {
        filter: { userId: req.user.id, itemType: 'track', itemId: id },
        update: { $setOnInsert: { savedAt: new Date(), tagIds: [] } },
        upsert: true,
      },
    }));
    await LibraryItem.bulkWrite(ops);
    res.json({ ok: true, liked: req.body.trackIds });
  })
);

router.delete(
  '/tracks',
  validate({ body: z.object({ trackIds: idList }) }),
  asyncHandler(async (req, res) => {
    const filter = { userId: req.user.id, itemType: 'track', itemId: { $in: req.body.trackIds } };
    const items = await LibraryItem.find(filter).lean();
    await LibraryItem.deleteMany(filter);
    const action = await logAction(req.user.id, 'UNLIKE_TRACKS', {
      summary: `Removed ${items.length} song${items.length === 1 ? '' : 's'} from Liked Songs`,
      payload: { items: items.map(({ _id, ...rest }) => rest) },
    });
    res.json({ ok: true, actionId: action._id, summary: action.summary });
  })
);

/* Save / unsave album, artist or someone else's playlist */
router.put(
  '/:type(album|artist|playlist)/:id',
  asyncHandler(async (req, res) => {
    await LibraryItem.updateOne(
      { userId: req.user.id, itemType: req.params.type, itemId: req.params.id },
      { $setOnInsert: { savedAt: new Date() } },
      { upsert: true }
    );
    res.json({ ok: true });
  })
);
router.delete(
  '/:type(album|artist|playlist)/:id',
  asyncHandler(async (req, res) => {
    await LibraryItem.deleteOne({ userId: req.user.id, itemType: req.params.type, itemId: req.params.id });
    res.json({ ok: true });
  })
);
router.get(
  '/saved/:type(album|artist|playlist)/:id',
  asyncHandler(async (req, res) => {
    const exists = await LibraryItem.exists({ userId: req.user.id, itemType: req.params.type, itemId: req.params.id });
    res.json({ saved: Boolean(exists) });
  })
);

/* ───────────────────────── Tags ───────────────────────── */
const TAG_COLORS = ['#A78BFA', '#38BDF8', '#F472B6', '#FB923C', '#2DD4BF', '#FACC15', '#F87171', '#818CF8'];

router.get('/tags', asyncHandler(async (req, res) => res.json({ tags: await Tag.find({ ownerId: req.user.id }).sort({ name: 1 }).lean() })));

router.post(
  '/tags',
  validate({ body: z.object({ name: z.string().trim().min(1).max(24), color: z.string().max(9).optional() }) }),
  asyncHandler(async (req, res) => {
    const count = await Tag.countDocuments({ ownerId: req.user.id });
    const tag = await Tag.create({
      ownerId: req.user.id,
      name: req.body.name.replace(/^#/, ''),
      color: req.body.color || TAG_COLORS[count % TAG_COLORS.length],
    });
    res.status(201).json({ tag });
  })
);

router.patch(
  '/tags/:id',
  validate({ body: z.object({ name: z.string().trim().min(1).max(24).optional(), color: z.string().max(9).optional() }) }),
  asyncHandler(async (req, res) => {
    const tag = await Tag.findOneAndUpdate({ _id: req.params.id, ownerId: req.user.id }, { $set: req.body }, { new: true });
    if (!tag) throw ApiError.notFound('Tag not found');
    res.json({ tag });
  })
);

router.delete(
  '/tags/:id',
  asyncHandler(async (req, res) => {
    const tag = await Tag.findOneAndDelete({ _id: req.params.id, ownerId: req.user.id });
    if (!tag) throw ApiError.notFound('Tag not found');
    await Promise.all([
      LibraryItem.updateMany({ userId: req.user.id, tagIds: tag._id }, { $pull: { tagIds: tag._id } }),
      PlaylistItem.updateMany({ tagIds: tag._id }, { $pull: { tagIds: tag._id } }),
      Playlist.updateMany({ ownerId: req.user.id, tagIds: tag._id }, { $pull: { tagIds: tag._id } }),
    ]);
    res.json({ ok: true });
  })
);

/** Bulk tag assignment for liked songs (library), playlist items or whole playlists. */
router.post(
  '/tags/assign',
  validate({
    body: z.object({
      target: z.enum(['library', 'playlistItem', 'playlist']),
      ids: idList, // track ids for "library"; item ids / playlist ids otherwise
      tagIds: z.array(objectId).min(1).max(20),
      mode: z.enum(['add', 'remove']).default('add'),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { target, ids, tagIds, mode } = req.body;
    const owned = await Tag.countDocuments({ _id: { $in: tagIds }, ownerId: req.user.id });
    if (owned !== tagIds.length) throw ApiError.forbidden('Unknown tag');
    const update = mode === 'add' ? { $addToSet: { tagIds: { $each: tagIds } } } : { $pull: { tagIds: { $in: tagIds } } };
    let result;
    if (target === 'library') {
      if (mode === 'add') {
        // Tagging a non-liked track saves it to the library as well.
        await LibraryItem.bulkWrite(
          ids.map((id) => ({
            updateOne: {
              filter: { userId: req.user.id, itemType: 'track', itemId: id },
              update: { $setOnInsert: { savedAt: new Date() }, $addToSet: { tagIds: { $each: tagIds } } },
              upsert: true,
            },
          }))
        );
      } else {
        result = await LibraryItem.updateMany({ userId: req.user.id, itemType: 'track', itemId: { $in: ids } }, update);
      }
    } else if (target === 'playlistItem') {
      result = await PlaylistItem.updateMany({ _id: { $in: ids } }, update);
    } else {
      result = await Playlist.updateMany({ _id: { $in: ids }, ownerId: req.user.id }, update);
    }
    res.json({ ok: true, modified: result?.modifiedCount ?? ids.length });
  })
);

/* ───────────────────────── Folders ───────────────────────── */
const MAX_DEPTH = 5;

router.post(
  '/folders',
  validate({
    body: z.object({
      name: z.string().trim().min(1).max(60),
      parentId: objectId.nullable().optional(),
      color: z.string().max(9).optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { name, parentId = null, color } = req.body;
    let ancestors = [];
    if (parentId) {
      const parent = await Folder.findOne({ _id: parentId, ownerId: req.user.id }).lean();
      if (!parent) throw ApiError.notFound('Parent folder not found');
      ancestors = [...parent.ancestors, parent._id];
      if (ancestors.length >= MAX_DEPTH) throw ApiError.badRequest(`Folders can be nested up to ${MAX_DEPTH} levels`);
    }
    const [position] = await nextPositions(Folder, { ownerId: req.user.id, parentId });
    const folder = await Folder.create({ ownerId: req.user.id, name, parentId, ancestors, position, color });
    res.status(201).json({ folder });
  })
);

router.patch(
  '/folders/:id',
  validate({
    body: z.object({
      name: z.string().trim().min(1).max(60).optional(),
      color: z.string().max(9).optional(),
      parentId: objectId.nullable().optional(),
      prevPosition: z.string().nullable().optional(),
      nextPosition: z.string().nullable().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const folder = await Folder.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!folder) throw ApiError.notFound('Folder not found');
    const { name, color, parentId, prevPosition, nextPosition } = req.body;
    if (name) folder.name = name;
    if (color) folder.color = color;

    if (parentId !== undefined && String(parentId) !== String(folder.parentId)) {
      let ancestors = [];
      if (parentId) {
        if (String(parentId) === String(folder._id)) throw ApiError.badRequest('A folder cannot contain itself');
        const parent = await Folder.findOne({ _id: parentId, ownerId: req.user.id }).lean();
        if (!parent) throw ApiError.notFound('Target folder not found');
        if (parent.ancestors.some((a) => String(a) === String(folder._id)))
          throw ApiError.badRequest('Cannot move a folder into its own sub-folder');
        ancestors = [...parent.ancestors, parent._id];
      }
      if (ancestors.length >= MAX_DEPTH) throw ApiError.badRequest(`Folders can be nested up to ${MAX_DEPTH} levels`);
      // Re-write the ancestor path of every descendant (materialized path).
      const descendants = await Folder.find({ ancestors: folder._id });
      for (const d of descendants) {
        const idx = d.ancestors.findIndex((a) => String(a) === String(folder._id));
        d.ancestors = [...ancestors, folder._id, ...d.ancestors.slice(idx + 1)];
        await d.save();
      }
      folder.parentId = parentId || null;
      folder.ancestors = ancestors;
      if (prevPosition === undefined && nextPosition === undefined) {
        [folder.position] = await nextPositions(Folder, { ownerId: req.user.id, parentId: folder.parentId });
      }
    }
    if (prevPosition !== undefined || nextPosition !== undefined) {
      folder.position = keyBetween(prevPosition ?? null, nextPosition ?? null);
    }
    await folder.save();
    res.json({ folder });
  })
);

router.delete(
  '/folders/:id',
  asyncHandler(async (req, res) => {
    const folder = await Folder.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!folder) throw ApiError.notFound('Folder not found');
    // Children (folders & playlists) move up to the deleted folder's parent — nothing is lost.
    const childFolders = await Folder.find({ parentId: folder._id });
    for (const child of childFolders) {
      const descendants = await Folder.find({ ancestors: child._id });
      for (const d of descendants) {
        d.ancestors = d.ancestors.filter((a) => String(a) !== String(folder._id));
        await d.save();
      }
      child.parentId = folder.parentId;
      child.ancestors = folder.ancestors;
      await child.save();
    }
    await Playlist.updateMany({ folderId: folder._id }, { $set: { folderId: folder.parentId } });
    await folder.deleteOne();
    res.json({ ok: true });
  })
);

export default router;
