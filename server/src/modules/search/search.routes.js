import { Router } from 'express';
import { z } from 'zod';
import { Album, Artist, LibraryItem, Playlist, Track } from '../../models/index.js';
import { asyncHandler, escapeRegex } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { decorateTracks, TRACK_LIST_FIELDS } from '../../services/track.service.js';

const router = Router();
const num = z.coerce.number().optional();

const querySchema = z.object({
  q: z.string().trim().max(100).optional().default(''),
  scope: z.enum(['catalog', 'library']).default('catalog'),
  mood: z.string().max(30).optional(),
  genre: z.string().max(30).optional(),
  yearMin: num,
  yearMax: num,
  bpmMin: num,
  bpmMax: num,
  energyMin: num,
  maxDurationMin: num,
  limit: z.coerce.number().min(1).max(100).default(40),
});

/**
 * Advanced search: free text + filters (mood, genre, year, BPM, energy, duration),
 * across the full catalog or only inside the user's library.
 * (Prototype uses anchored/partial regex; production → MongoDB Atlas Search.)
 */
router.get(
  '/',
  requireAuth,
  validate({ query: querySchema }),
  asyncHandler(async (req, res) => {
    const f = req.validQuery;
    const trackFilter = {};
    if (f.q) {
      const rx = new RegExp(escapeRegex(f.q), 'i');
      trackFilter.$or = [{ title: rx }, { artistNames: rx }, { albumTitle: rx }];
    }
    if (f.mood) trackFilter.moods = f.mood;
    if (f.genre) trackFilter.genres = f.genre;
    if (f.yearMin || f.yearMax) trackFilter.releaseYear = { ...(f.yearMin && { $gte: f.yearMin }), ...(f.yearMax && { $lte: f.yearMax }) };
    if (f.bpmMin || f.bpmMax)
      trackFilter['audioFeatures.bpm'] = { ...(f.bpmMin && { $gte: f.bpmMin }), ...(f.bpmMax && { $lte: f.bpmMax }) };
    if (f.energyMin) trackFilter['audioFeatures.energy'] = { $gte: f.energyMin };
    if (f.maxDurationMin) trackFilter.durationMs = { $lte: f.maxDurationMin * 60000 };

    if (f.scope === 'library') {
      const liked = await LibraryItem.find({ userId: req.user.id, itemType: 'track' }).select('itemId').lean();
      trackFilter._id = { $in: liked.map((l) => l.itemId) };
    }

    const tracks = await Track.find(trackFilter).select(TRACK_LIST_FIELDS).sort({ playCount: -1 }).limit(f.limit).lean();

    let artists = [];
    let albums = [];
    let playlists = [];
    if (f.q) {
      const rx = new RegExp(escapeRegex(f.q), 'i');
      [artists, albums, playlists] = await Promise.all([
        Artist.find({ name: rx }).limit(8).lean(),
        Album.find({ $or: [{ title: rx }, { artistName: rx }] }).limit(8).lean(),
        Playlist.find({
          name: rx,
          deletedAt: null,
          $or: [{ ownerId: req.user.id }, { visibility: 'public' }, { 'collaborators.userId': req.user.id }],
        })
          .limit(8)
          .lean(),
      ]);
    }

    res.json({ tracks: await decorateTracks(req.user.id, tracks), artists, albums, playlists });
  })
);

/** Facets for the filter panel. */
router.get(
  '/facets',
  requireAuth,
  asyncHandler(async (_req, res) => {
    const [moods, genres, years] = await Promise.all([
      Track.distinct('moods'),
      Track.distinct('genres'),
      Track.aggregate([{ $group: { _id: null, min: { $min: '$releaseYear' }, max: { $max: '$releaseYear' } } }]),
    ]);
    res.json({ moods: moods.sort(), genres: genres.sort(), years: years[0] ?? { min: 2000, max: 2026 } });
  })
);

export default router;
