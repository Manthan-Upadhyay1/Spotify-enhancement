import { Router } from 'express';
import { Album, Artist, DEFAULT_HOME_LAYOUT, Playlist, Track, User } from '../../models/index.js';
import { asyncHandler } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { decorateTracks, TRACK_LIST_FIELDS } from '../../services/track.service.js';

const router = Router();
router.use(requireAuth);

const MOOD_DEFS = [
  { key: 'focus', label: 'Deep Focus', tagline: 'Minimal distractions, steady pulse', from: '#8B7CF6', to: '#1E1B4B' },
  { key: 'chill', label: 'Chill & Unwind', tagline: 'Warm textures & slow grooves', from: '#38BDF8', to: '#0C4A6E' },
  { key: 'workout', label: 'High Energy', tagline: 'Driving tempo & crisp percussion', from: '#1ED760', to: '#064E3B' },
  { key: 'late-night', label: 'Late Night', tagline: 'Neon synths after midnight', from: '#E879F9', to: '#4A044E' },
  { key: 'upbeat', label: 'Upbeat & Bright', tagline: 'Lift the room energy', from: '#FB923C', to: '#7C2D12' },
  { key: 'melancholy', label: 'Melancholy', tagline: 'Reflective chords & rain', from: '#60A5FA', to: '#172554' },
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
      Track.find().select(TRACK_LIST_FIELDS).sort({ releaseYear: -1, playCount: -1 }).limit(12).lean(),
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
