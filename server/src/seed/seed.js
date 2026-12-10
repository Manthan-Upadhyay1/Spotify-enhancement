import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import {
  ActionLog,
  Album,
  Artist,
  DEFAULT_HOME_LAYOUT,
  Folder,
  LibraryItem,
  ListeningHistory,
  PlaybackSession,
  Playlist,
  PlaylistItem,
  QueueHistory,
  Tag,
  Track,
  User,
  Vote,
} from '../models/index.js';
import { coverFor } from '../utils/cover.js';
import { nKeysBetween } from '../utils/fractionalIndex.js';
import { toSnapshot } from '../services/track.service.js';
import { generateAudio } from './generateAudio.js';

const ARTISTS_DATA = [
  { name: 'Kaelen Vance', bio: 'Analog synthscapes and nocturnal architecture.', genres: ['Synthwave', 'Electronic'], monthlyListeners: 1420000, verified: true },
  { name: 'Nora Lin', bio: 'Dusty tape loops, Rhodes chords and late-night beats.', genres: ['Lo-Fi', 'Jazz Hop'], monthlyListeners: 980000, verified: true },
  { name: 'Glass Harbor', bio: 'Dreamy coastal indie rock with shimmering guitars.', genres: ['Indie', 'Alternative'], monthlyListeners: 2150000, verified: true },
  { name: 'Soren & The Pulse', bio: 'High-tempo melodic techno and kinetic percussion.', genres: ['Electronic', 'Synthwave'], monthlyListeners: 1790000, verified: true },
  { name: 'Mila Solis', bio: 'Velvet R&B vocals over warm sub-bass.', genres: ['R&B', 'Lo-Fi'], monthlyListeners: 1120000, verified: true },
  { name: 'Atelier Koto', bio: 'Minimalist acoustic-electronic textures for deep work.', genres: ['Ambient', 'Lo-Fi'], monthlyListeners: 640000, verified: true },
  { name: 'Velvet Telemetry', bio: 'Alternative post-punk rhythms and cinematic strings.', genres: ['Alternative', 'Indie'], monthlyListeners: 890000, verified: false },
  { name: 'Juniper District', bio: 'Warm brass, vinyl crackle, and upright bass.', genres: ['Jazz Hop', 'R&B'], monthlyListeners: 760000, verified: true },
];

const ALBUMS_DATA = [
  { title: 'Obsidian Skyline', artistIdx: 0, year: 2025, type: 'album', genres: ['Synthwave', 'Electronic'] },
  { title: 'Rain on Cassette', artistIdx: 1, year: 2024, type: 'album', genres: ['Lo-Fi', 'Jazz Hop'] },
  { title: 'Tidal Echoes', artistIdx: 2, year: 2023, type: 'album', genres: ['Indie', 'Alternative'] },
  { title: 'Kinetic Meridian', artistIdx: 3, year: 2025, type: 'album', genres: ['Electronic', 'Synthwave'] },
  { title: 'Amber Afterhours', artistIdx: 4, year: 2024, type: 'album', genres: ['R&B', 'Lo-Fi'] },
  { title: 'Quiet Blueprints', artistIdx: 5, year: 2026, type: 'album', genres: ['Ambient'] },
  { title: 'Signal & Static', artistIdx: 6, year: 2022, type: 'album', genres: ['Alternative', 'Indie'] },
  { title: 'Midnight Espresso', artistIdx: 7, year: 2023, type: 'album', genres: ['Jazz Hop', 'R&B'] },
  { title: 'Neon Transit EP', artistIdx: 0, year: 2026, type: 'ep', genres: ['Synthwave'] },
  { title: 'Paper Lanterns', artistIdx: 5, year: 2021, type: 'album', genres: ['Ambient', 'Lo-Fi'] },
];

const TRACK_SPECS = [
  // Album 0: Obsidian Skyline
  ['Midnight Static', 0, 214000, 102, 64, 48, ['late-night', 'focus'], 'Album Version', 'ISRC-RES-001', 'groove-1.wav'],
  ['Chromium Dawn', 0, 238000, 118, 76, 62, ['late-night', 'upbeat'], 'Album Version', 'ISRC-RES-002', 'groove-3.wav'],
  ['Glass Overpass', 0, 196000, 96, 54, 44, ['focus', 'chill'], 'Album Version', 'ISRC-RES-003', 'groove-2.wav'],
  ['Horizon Line', 0, 252000, 124, 82, 70, ['workout', 'upbeat'], 'Album Version', 'ISRC-RES-004', 'groove-6.wav'],
  // Album 1: Rain on Cassette
  ['Warm Vinyl Fog', 1, 168000, 78, 34, 52, ['chill', 'focus'], 'Album Version', 'ISRC-RES-005', 'groove-4.wav'],
  ['Library Window', 1, 184000, 84, 38, 58, ['focus', 'chill'], 'Album Version', 'ISRC-RES-006', 'groove-7.wav'],
  ['Tea at 2AM', 1, 154000, 74, 28, 42, ['late-night', 'chill'], 'Album Version', 'ISRC-RES-007', 'groove-4.wav'],
  ['Subway Sketches', 1, 192000, 90, 46, 61, ['focus', 'upbeat'], 'Album Version', 'ISRC-RES-008', 'groove-1.wav'],
  // Album 2: Tidal Echoes
  ['Saltwater Static', 2, 224000, 116, 72, 68, ['upbeat', 'chill'], 'Album Version', 'ISRC-RES-009', 'groove-5.wav'],
  ['Golden Hour Ferry', 2, 241000, 108, 65, 79, ['upbeat', 'chill'], 'Album Version', 'ISRC-RES-010', 'groove-8.wav'],
  ['Lighthouse Tape', 2, 209000, 92, 48, 39, ['melancholy', 'chill'], 'Album Version', 'ISRC-RES-011', 'groove-2.wav'],
  ['Harbor Lights', 2, 198000, 122, 78, 74, ['upbeat', 'workout'], 'Album Version', 'ISRC-RES-012', 'groove-3.wav'],
  // Album 3: Kinetic Meridian
  ['Velocity Vector', 3, 218000, 134, 92, 72, ['workout', 'upbeat'], 'Album Version', 'ISRC-RES-013', 'groove-6.wav'],
  ['Carbon Sprint', 3, 205000, 140, 96, 66, ['workout'], 'Album Version', 'ISRC-RES-014', 'groove-6.wav'],
  ['Threshold 130', 3, 246000, 130, 88, 60, ['workout', 'late-night'], 'Album Version', 'ISRC-RES-015', 'groove-3.wav'],
  ['Afterburner', 3, 190000, 128, 86, 78, ['workout', 'upbeat'], 'Album Version', 'ISRC-RES-016', 'groove-8.wav'],
  // Album 4: Amber Afterhours
  ['Velvet Streetlight', 4, 211000, 88, 52, 54, ['late-night', 'chill'], 'Album Version', 'ISRC-RES-017', 'groove-1.wav'],
  ['Silk & Static', 4, 195000, 82, 44, 49, ['chill', 'melancholy'], 'Album Version', 'ISRC-RES-018', 'groove-4.wav'],
  ['Solstice Glow', 4, 228000, 98, 60, 71, ['upbeat', 'chill'], 'Album Version', 'ISRC-RES-019', 'groove-2.wav'],
  ['Moonlit Corridor', 4, 204000, 76, 36, 35, ['late-night', 'melancholy'], 'Album Version', 'ISRC-RES-020', 'groove-7.wav'],
  // Album 5: Quiet Blueprints
  ['Graphite Grid', 5, 260000, 72, 22, 46, ['focus', 'chill'], 'Album Version', 'ISRC-RES-021', 'groove-7.wav'],
  ['Stillness Study I', 5, 234000, 68, 18, 40, ['focus'], 'Album Version', 'ISRC-RES-022', 'groove-7.wav'],
  ['Parallel Rooms', 5, 245000, 86, 30, 50, ['focus', 'chill'], 'Album Version', 'ISRC-RES-023', 'groove-4.wav'],
  ['Soft Geometry', 5, 219000, 94, 38, 55, ['focus', 'late-night'], 'Album Version', 'ISRC-RES-024', 'groove-1.wav'],
  // Album 6: Signal & Static
  ['Broken Antenna', 6, 212000, 126, 84, 41, ['workout', 'melancholy'], 'Album Version', 'ISRC-RES-025', 'groove-6.wav'],
  ['Grey Platform', 6, 230000, 112, 68, 34, ['melancholy', 'late-night'], 'Album Version', 'ISRC-RES-026', 'groove-5.wav'],
  ['Northern Rail', 6, 201000, 119, 77, 58, ['workout', 'upbeat'], 'Album Version', 'ISRC-RES-027', 'groove-8.wav'],
  ['Last Train Out', 6, 248000, 96, 50, 32, ['melancholy', 'chill'], 'Album Version', 'ISRC-RES-028', 'groove-2.wav'],
  // Album 7: Midnight Espresso
  ['Bistro Corner', 7, 176000, 88, 45, 66, ['chill', 'focus'], 'Album Version', 'ISRC-RES-029', 'groove-1.wav'],
  ['Brass & Rain', 7, 198000, 92, 49, 59, ['chill', 'late-night'], 'Album Version', 'ISRC-RES-030', 'groove-2.wav'],
  ['Roasted Notes', 7, 165000, 84, 42, 64, ['focus', 'chill'], 'Album Version', 'ISRC-RES-031', 'groove-4.wav'],
  ['Fifth Avenue Swing', 7, 206000, 114, 71, 82, ['upbeat'], 'Album Version', 'ISRC-RES-032', 'groove-5.wav'],
  // Album 8: Neon Transit EP (includes alternate ISRC version of Midnight Static!)
  ['Midnight Static (Radio Edit)', 8, 178000, 102, 66, 50, ['late-night', 'focus'], 'Radio Edit', 'ISRC-RES-001', 'groove-1.wav'],
  ['Chrome Corridor', 8, 222000, 124, 80, 62, ['workout', 'late-night'], 'EP Version', 'ISRC-RES-033', 'groove-3.wav'],
  ['Night Bus 404', 8, 208000, 110, 62, 48, ['late-night', 'focus'], 'EP Version', 'ISRC-RES-034', 'groove-5.wav'],
  ['Signal Fade (Live)', 8, 240000, 98, 56, 45, ['late-night', 'melancholy'], 'Live', 'ISRC-RES-003', 'groove-2.wav'],
  // Album 9: Paper Lanterns
  ['Cedar Courtyard', 9, 250000, 70, 20, 52, ['focus', 'chill'], 'Album Version', 'ISRC-RES-035', 'groove-7.wav'],
  ['Origami Dusk', 9, 216000, 80, 32, 48, ['focus', 'melancholy'], 'Album Version', 'ISRC-RES-036', 'groove-4.wav'],
];

async function seed() {
  const audioInfo = generateAudio();
  console.log(`[seed] audio ready (${audioInfo.created} created, ${audioInfo.total} total) in ${audioInfo.dir}`);

  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Artist.deleteMany({}),
    Album.deleteMany({}),
    Track.deleteMany({}),
    Folder.deleteMany({}),
    Tag.deleteMany({}),
    Playlist.deleteMany({}),
    PlaylistItem.deleteMany({}),
    Vote.deleteMany({}),
    LibraryItem.deleteMany({}),
    PlaybackSession.deleteMany({}),
    QueueHistory.deleteMany({}),
    ActionLog.deleteMany({}),
  ]);
  await ListeningHistory.deleteMany({}).catch(() => {});

  const passwordHash = await bcrypt.hash('demo1234', 10);
  const [alex, maya] = await User.insertMany([
    {
      username: 'alex',
      email: 'alex@resonance.app',
      displayName: 'Alex Rivera',
      passwordHash,
      avatarColor: '#1ED760',
      preferences: { homeLayout: DEFAULT_HOME_LAYOUT, confirmQueueReplace: true, reduceMotion: false },
    },
    {
      username: 'maya',
      email: 'maya@resonance.app',
      displayName: 'Maya Chen',
      passwordHash,
      avatarColor: '#8B7CF6',
      preferences: { homeLayout: DEFAULT_HOME_LAYOUT, confirmQueueReplace: true, reduceMotion: false },
    },
  ]);

  const artists = await Artist.insertMany(
    ARTISTS_DATA.map((a) => ({ ...a, cover: coverFor(a.name, 'waves') }))
  );

  const albums = await Album.insertMany(
    ALBUMS_DATA.map((al) => {
      const artist = artists[al.artistIdx];
      return {
        title: al.title,
        artistId: artist._id,
        artistName: artist.name,
        cover: coverFor(`${artist.name}-${al.title}`, 'disc'),
        releaseDate: new Date(Date.UTC(al.year, 4, 15)),
        type: al.type,
        genres: al.genres,
      };
    })
  );

  const albumTrackNums = new Map();
  const tracks = await Track.insertMany(
    TRACK_SPECS.map(([title, albumIdx, durationMs, bpm, energy, valence, moods, versionLabel, isrc, audioUrl], i) => {
      const album = albums[albumIdx];
      const num = (albumTrackNums.get(albumIdx) || 0) + 1;
      albumTrackNums.set(albumIdx, num);
      return {
        title,
        artistIds: [album.artistId],
        albumId: album._id,
        trackNumber: num,
        durationMs,
        audioUrl,
        explicit: i % 9 === 0,
        artistNames: [album.artistName],
        albumTitle: album.title,
        cover: album.cover,
        audioFeatures: { bpm, energy, valence, danceability: Math.min(95, Math.round((energy + bpm * 0.4) * 0.65)) },
        moods,
        genres: album.genres,
        language: 'English',
        releaseYear: album.releaseDate.getUTCFullYear(),
        versionLabel,
        isrc,
        playCount: 15000 + ((i * 7919) % 280000),
      };
    })
  );

  // Folders (nested) for Alex
  const fPos = nKeysBetween(null, null, 3);
  const workFolder = await Folder.create({ ownerId: alex._id, name: 'Work & Focus', parentId: null, ancestors: [], position: fPos[0], color: '#8B7CF6' });
  const energyFolder = await Folder.create({ ownerId: alex._id, name: 'Motion & Energy', parentId: null, ancestors: [], position: fPos[1], color: '#1ED760' });
  const sharedFolder = await Folder.create({ ownerId: alex._id, name: 'Shared Sessions', parentId: null, ancestors: [], position: fPos[2], color: '#38BDF8' });
  const [subPos] = nKeysBetween(null, null, 1);
  const deepCodingFolder = await Folder.create({
    ownerId: alex._id,
    name: 'Deep Coding',
    parentId: workFolder._id,
    ancestors: [workFolder._id],
    position: subPos,
    color: '#A78BFA',
  });

  // Tags for Alex
  const tagDefs = [
    ['deep-work', '#8B7CF6'],
    ['night-drive', '#38BDF8'],
    ['gym', '#1ED760'],
    ['vinyl', '#F59E0B'],
    ['vocals', '#F472B6'],
    ['instrumental', '#2DD4BF'],
  ];
  const tags = await Tag.insertMany(tagDefs.map(([name, color]) => ({ ownerId: alex._id, name, color })));
  const tagByName = Object.fromEntries(tags.map((t) => [t.name, t]));

  // Playlists for Alex
  const pPosRoot = nKeysBetween(null, null, 3);
  const plLateNight = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Late Night Architecture',
    description: 'Synths and warm grooves for midnight builds. Contains 1 exact & 1 version duplicate to demo Duplicate Guard.',
    folderId: deepCodingFolder._id,
    position: 'a0',
    visibility: 'public',
    cover: coverFor('Late Night Architecture', 'moon'),
  });

  const plRoadtrip = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Friday Night Roadtrip',
    description: 'Collaborative session with Maya — vote tracks up or down in real time.',
    folderId: sharedFolder._id,
    position: 'a0',
    visibility: 'public',
    isCollaborative: true,
    collaborators: [{ userId: maya._id, username: maya.username, role: 'editor' }],
    cover: coverFor('Friday Night Roadtrip', 'sparkles'),
  });

  const plCardio = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Cardio Pulse',
    description: 'High BPM electronic & synthwave for runs.',
    folderId: energyFolder._id,
    position: 'a0',
    visibility: 'private',
    cover: coverFor('Cardio Pulse', 'zap'),
  });

  const plSunday = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Sunday Vinyl',
    description: 'Lo-fi, jazz hop and coastal indie.',
    folderId: null,
    position: pPosRoot[0],
    visibility: 'public',
    cover: coverFor('Sunday Vinyl', 'disc'),
  });

  const plSmartFocus = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Focus Flow (< 105 BPM)',
    description: 'Auto-updating smart playlist: mood = focus AND BPM < 105.',
    folderId: null,
    position: pPosRoot[1],
    visibility: 'public',
    type: 'smart',
    smartRules: {
      match: 'all',
      scope: 'catalog',
      rules: [
        { field: 'mood', operator: 'is', value: 'focus' },
        { field: 'bpm', operator: 'lt', value: 105 },
      ],
      limit: 50,
      sortBy: 'bpm',
    },
    cover: coverFor('Focus Flow', 'sparkles'),
    trackCount: tracks.filter((t) => t.moods.includes('focus') && t.audioFeatures.bpm < 105).length,
    totalDurationMs: tracks
      .filter((t) => t.moods.includes('focus') && t.audioFeatures.bpm < 105)
      .reduce((s, t) => s + t.durationMs, 0),
  });

  const plSmartEnergy = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'High Energy Boost',
    description: 'Auto-updating smart playlist: energy > 70 AND BPM > 115.',
    folderId: null,
    position: pPosRoot[2],
    visibility: 'public',
    type: 'smart',
    smartRules: {
      match: 'all',
      scope: 'catalog',
      rules: [
        { field: 'energy', operator: 'gt', value: 70 },
        { field: 'bpm', operator: 'gt', value: 115 },
      ],
      limit: 50,
      sortBy: 'energy',
    },
    cover: coverFor('High Energy Boost', 'flame'),
    trackCount: tracks.filter((t) => t.audioFeatures.energy > 70 && t.audioFeatures.bpm > 115).length,
    totalDurationMs: tracks
      .filter((t) => t.audioFeatures.energy > 70 && t.audioFeatures.bpm > 115)
      .reduce((s, t) => s + t.durationMs, 0),
  });

  // Helper to populate normal playlists
  async function populate(pl, entries) {
    const pos = nKeysBetween(null, null, entries.length);
    const docs = await PlaylistItem.insertMany(
      entries.map((entry, idx) => {
        const track = entry.track || entry;
        return {
          playlistId: pl._id,
          trackId: track._id,
          addedBy: (entry.user || alex)._id,
          addedByName: (entry.user || alex).username,
          position: pos[idx],
          tagIds: entry.tagIds || [],
          voteScore: entry.voteScore || 0,
        };
      })
    );
    const totalDurationMs = entries.reduce((s, e) => s + (e.track || e).durationMs, 0);
    await Playlist.updateOne({ _id: pl._id }, { $set: { trackCount: docs.length, totalDurationMs } });
    return docs;
  }

  // 1. Late Night Architecture: 12 tracks including 1 exact dup (track[0]) + 1 version dup (track[32] shares ISRC with track[0])
  await populate(plLateNight, [
    { track: tracks[0], tagIds: [tagByName['deep-work']._id, tagByName['night-drive']._id] },
    { track: tracks[2], tagIds: [tagByName['deep-work']._id] },
    { track: tracks[4], tagIds: [tagByName['vinyl']._id] },
    { track: tracks[6], tagIds: [tagByName['instrumental']._id] },
    { track: tracks[16], tagIds: [tagByName['night-drive']._id] },
    { track: tracks[19], tagIds: [tagByName['night-drive']._id] },
    { track: tracks[20], tagIds: [tagByName['deep-work']._id, tagByName['instrumental']._id] },
    { track: tracks[23], tagIds: [tagByName['deep-work']._id] },
    { track: tracks[29], tagIds: [tagByName['vinyl']._id] },
    { track: tracks[34], tagIds: [tagByName['night-drive']._id] },
    { track: tracks[0], tagIds: [tagByName['night-drive']._id] }, // exact duplicate!
    { track: tracks[32], tagIds: [tagByName['night-drive']._id] }, // ISRC version duplicate!
  ]);

  // 2. Friday Night Roadtrip (Collaborative between Alex & Maya)
  const roadtripItems = await populate(plRoadtrip, [
    { track: tracks[1], user: alex, voteScore: 2 },
    { track: tracks[8], user: maya, voteScore: 1 },
    { track: tracks[9], user: alex, voteScore: 2 },
    { track: tracks[11], user: maya, voteScore: 0 },
    { track: tracks[12], user: alex, voteScore: 1 },
    { track: tracks[15], user: maya, voteScore: -1 },
    { track: tracks[18], user: alex, voteScore: 1 },
    { track: tracks[26], user: maya, voteScore: 2 },
    { track: tracks[31], user: alex, voteScore: 0 },
    { track: tracks[33], user: maya, voteScore: 1 },
  ]);
  await Vote.insertMany([
    { playlistItemId: roadtripItems[0]._id, userId: alex._id, value: 1 },
    { playlistItemId: roadtripItems[0]._id, userId: maya._id, value: 1 },
    { playlistItemId: roadtripItems[1]._id, userId: alex._id, value: 1 },
    { playlistItemId: roadtripItems[5]._id, userId: alex._id, value: -1 },
  ]);

  // 3. Cardio Pulse
  await populate(plCardio, [
    tracks[3], tracks[11], tracks[12], tracks[13], tracks[14], tracks[15], tracks[24], tracks[33],
  ]);

  // 4. Sunday Vinyl
  await populate(plSunday, [
    tracks[4], tracks[5], tracks[7], tracks[10], tracks[17], tracks[27], tracks[28], tracks[30],
  ]);

  // Liked Songs (22 tracks) + saved albums/artists for Alex
  const likedTracks = tracks.slice(0, 22);
  await LibraryItem.insertMany([
    ...likedTracks.map((t, i) => ({
      userId: alex._id,
      itemType: 'track',
      itemId: t._id,
      tagIds: i % 3 === 0 ? [tagByName['deep-work']._id] : i % 3 === 1 ? [tagByName['night-drive']._id] : [tagByName['vinyl']._id],
      savedAt: new Date(Date.now() - i * 3600_000),
    })),
    { userId: alex._id, itemType: 'album', itemId: albums[0]._id },
    { userId: alex._id, itemType: 'album', itemId: albums[1]._id },
    { userId: alex._id, itemType: 'album', itemId: albums[4]._id },
    { userId: alex._id, itemType: 'artist', itemId: artists[0]._id },
    { userId: alex._id, itemType: 'artist', itemId: artists[2]._id },
    { userId: alex._id, itemType: 'artist', itemId: artists[4]._id },
  ]);

  // Active PlaybackSession for Alex
  await PlaybackSession.create({
    userId: alex._id,
    current: { uid: 'seed-cur-1', ord: 0, track: toSnapshot(tracks[0]) },
    positionMs: 0,
    isPlaying: false,
    context: { type: 'playlist', id: String(plLateNight._id), name: plLateNight.name },
    manualQueue: [
      { uid: 'seed-mq-1', ord: 0, track: toSnapshot(tracks[12]) },
      { uid: 'seed-mq-2', ord: 1, track: toSnapshot(tracks[18]) },
    ],
    contextQueue: [
      { uid: 'seed-cq-1', ord: 1, track: toSnapshot(tracks[2]) },
      { uid: 'seed-cq-2', ord: 2, track: toSnapshot(tracks[4]) },
      { uid: 'seed-cq-3', ord: 3, track: toSnapshot(tracks[6]) },
      { uid: 'seed-cq-4', ord: 4, track: toSnapshot(tracks[16]) },
      { uid: 'seed-cq-5', ord: 5, track: toSnapshot(tracks[20]) },
    ],
    played: [],
    shuffle: false,
    repeat: 'off',
    version: 1,
  });

  // QueueHistory snapshots for Alex
  await QueueHistory.insertMany([
    {
      userId: alex._id,
      label: 'Thursday evening coding session',
      contextName: 'Focus Flow (< 105 BPM)',
      reason: 'manual',
      tracks: [tracks[0], tracks[5], tracks[20], tracks[21], tracks[22], tracks[28]].map(toSnapshot),
      startedAt: new Date(Date.now() - 28 * 3600_000),
      endedAt: new Date(Date.now() - 26 * 3600_000),
    },
    {
      userId: alex._id,
      label: 'Morning run warmup (auto-saved)',
      contextName: 'Cardio Pulse',
      reason: 'replaced',
      tracks: [tracks[12], tracks[13], tracks[14], tracks[15], tracks[3]].map(toSnapshot),
      startedAt: new Date(Date.now() - 10 * 3600_000),
      endedAt: new Date(Date.now() - 9 * 3600_000),
    },
  ]);

  console.log(
    `[seed] done! Users: alex / maya (password: demo1234) · Artists: ${artists.length} · Albums: ${albums.length} · Tracks: ${tracks.length} · Playlists: 6`
  );
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('[seed] failed:', err);
  process.exit(1);
});
