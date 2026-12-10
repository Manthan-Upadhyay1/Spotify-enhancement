import { Router } from 'express';
import { Album, Artist, DEFAULT_HOME_LAYOUT, Playlist, Track, User } from '../../models/index.js';
import { asyncHandler } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { decorateTracks, TRACK_LIST_FIELDS } from '../../services/track.service.js';

const router = Router();
router.use(requireAuth);

const MOOD_DEFS = [
  { key: 'party', label: 'Party & Club', tagline: 'High-energy Bollywood remixes', from: '#1F2229', to: '#15171C' },
  { key: 'late-night', label: 'Late Night', tagline: 'Melodic techno & after-hours', from: '#1F2229', to: '#15171C' },
  { key: 'romantic', label: 'Romantic', tagline: 'Soulful mashups & love mixes', from: '#1F2229', to: '#15171C' },
  { key: 'workout', label: 'Workout', tagline: 'Driving BPM & bass drops', from: '#1F2229', to: '#15171C' },
  { key: 'chill', label: 'Chill & Unwind', tagline: 'Warm grooves & acoustic vibes', from: '#1F2229', to: '#15171C' },
  { key: 'upbeat', label: 'Upbeat', tagline: 'Feel-good anthems & mashups', from: '#1F2229', to: '#15171C' },
];

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const userId = req.user.id;
    const [user, yourPlaylists, madeForYou, topAlbums, artists, recentTracks, moodCounts] = await Promise.all([
      User.findById(userId).select('preferences').lean(),
      Playlist.find({
        deletedAt: null,
        $or: [{ ownerId: userId }, { 'collaborators.userId': userId }],
      })
        .sort({ updatedAt: -1 })
        .limit(12)
        .lean(),
      Playlist.find({
        deletedAt: null,
        $or: [{ type: 'smart' }, { visibility: 'public' }],
      })
        .sort({ updatedAt: -1 })
        .limit(8)
        .lean(),
      Album.find().sort({ releaseDate: -1 }).limit(10).lean(),
      Artist.find().sort({ monthlyListeners: -1 }).limit(10).lean(),
      Track.find().select(TRACK_LIST_FIELDS).sort({ playCount: -1 }).limit(26).lean(),
      Track.aggregate([{ $unwind: '$moods' }, { $group: { _id: '$moods', count: { $sum: 1 } } }]),
    ]);

    const moodCountMap = new Map(moodCounts.map((m) => [m._id, m.count]));
    const moods = MOOD_DEFS.map((m) => ({ ...m, trackCount: moodCountMap.get(m.key) ?? 0 }));

    const jumpBack = [
      ...yourPlaylists.slice(0, 4).map((p) => ({ kind: 'playlist', _id: p._id, title: p.name, subtitle: `${p.trackCount || 0} tracks`, cover: p.cover, type: p.type })),
      ...topAlbums.slice(0, 2).map((a) => ({ kind: 'album', _id: a._id, title: a.title, subtitle: a.artistName, cover: a.cover })),
    ].slice(0, 6);

    const layout = user?.preferences?.homeLayout?.length ? user.preferences.homeLayout : DEFAULT_HOME_LAYOUT;

    res.json({
      layout,
      jumpBack,
      moods,
      yourPlaylists,
      madeForYou,
      topAlbums,
      artists,
      newReleases: await decorateTracks(userId, recentTracks),
    });
  })
);

export default router;
