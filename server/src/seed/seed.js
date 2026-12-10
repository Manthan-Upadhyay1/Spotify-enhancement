import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MEDIA_DIR = path.resolve(__dirname, '../../media');

const MP3_BYTE_LENGTHS = {
  'Aaj Ki Raat (TaBiz Melodic Techno Remix) Madhubanti Bagchi X TaBiz.mp3': 16111540,
  'Aankhon Se Tune Kya Keh Diya (TaBiz EDM Mix).mp3': 21863161,
  'Ae Ajnabi X Love Is Gone (TaBiz Mashup Mix).mp3': 19998825,
  'Arabic Kuthu - Halamithi Habibo (TaBiz Remix).mp3': 12594423,
  'Chaar Bottle Vodka (TaBiz Party Animal Mix) Yo Yo Honey Singh X TaBiz.mp3': 13998295,
  'Chand Sifarish (TaBiz Progressive House Mix) KSHMR X Kailash Kher X Shaan X TaBiz.mp3': 14388238,
  'Dekha Tujhe To (Cyberpunk Remix).mp3': 17635506,
  'Dil Ibaadat (TaBiz Cyberpunk Remix).mp3': 21626612,
  'Jehda Nasha Remix (TaBiz Mashup Mix) EDM Edition.mp3': 12898561,
  'Jhalak Dikhhla Jaa (TaBiz Remix) Private Party Edition.mp3': 15765548,
  'Kabhi Haa Kabhi Naa X Dj Got Is Falling In Love Again (TaBiz Mashup Mix).mp3': 17720537,
  'Kaho Na Kaho (TaBiz EDM Remix) Ft. Tasleema Nasreen Khan.mp3': 12910806,
  'KGF - Gali Gali (TaBiz Dubstep Remix) TaBiz X Zomboy.mp3': 11166933,
  'Kya Mujhe Pyar Hai (TaBiz Another Love Mix).mp3': 19194638,
  'Kyaa Baat Haii 2.0 Remix (TaBiz Mashup Mix).mp3': 6401035,
  'Muhmmad Samie - Tera Aastan (TaBiz Remix).mp3': 35760601,
  'Ramta Jogi (TaBiz Remix).mp3': 31016688,
  'Saiyaan Ji (TaBiz Club Mix) Yo Yo Honey Singh X Danny Brown X TaBiz.mp3': 14850255,
  'Silsila Ye Chahat Ka (TaBiz Broken Love Mix) TaBiz X Shreya Ghoshal.mp3': 12535969,
  'TaBiz - Dum Maro Dum (Ft. Falu).mp3': 13268561,
  'TaBiz X Martin Garrix - Tum Mile (TaBiz Love Reprise) EDM Edition.mp3': 10380460,
  'Titliaan Warga Remix (TaBiz Mashup Mix).mp3': 8358279,
  'Yaar Naa Miley (TaBiz EDM Remix) Yo Yo Honey Singh X TaBiz.mp3': 13901528,
  'Yo Yo Honey Singh - Moscow Mashuka (TaBiz Remix).mp3': 14099559,
  'Zara Zara (TaBiz Erotic Love Mix) Heartbeat Edition.mp3': 27540575,
};

function estimateMp3DurationMs(filename) {
  let bytes = MP3_BYTE_LENGTHS[filename] || 0;
  try {
    const stat = fs.statSync(path.join(MEDIA_DIR, filename));
    if (stat.size > 0) bytes = stat.size;
  } catch {
    // Fallback to known byte size when local media directory is omitted in cloud builds
  }
  if (!bytes) return 240_000;
  // Approximate duration for ~320kbps MP3 (40 KB/sec), clamped cleanly
  return Math.max(120_000, Math.min(600_000, Math.round((bytes / 40_000) * 1000)));
}

function makeCover(seed, imageFile, glyph = 'disc') {
  const base = coverFor(seed, glyph);
  return { ...base, imageUrl: `/covers/${imageFile}` };
}

const ARTISTS_DATA = [
  { name: 'TaBiz', bio: 'Bollywood melodic techno, mashups & progressive club edits.', genres: ['Bollywood', 'EDM', 'Mashup'], monthlyListeners: 2450000, verified: true, img: '14_midnight_melodies.jpg' },
  { name: 'Yo Yo Honey Singh', bio: 'Chart-topping hip-hop, party anthems and club bangers.', genres: ['Bollywood', 'Club'], monthlyListeners: 4120000, verified: true, img: '14_music_on.jpg' },
  { name: 'Shreya Ghoshal', bio: 'Iconic playback vocalist blending classical grace with modern remixes.', genres: ['Bollywood', 'Romantic'], monthlyListeners: 5200000, verified: true, img: '03_tranquility.jpg' },
  { name: 'Madhubanti Bagchi', bio: 'Sultry contemporary Bollywood vocals & nocturnal grooves.', genres: ['Bollywood', 'Melodic Techno'], monthlyListeners: 1980000, verified: true, img: '15_higher_dreams.jpg' },
  { name: 'Kailash Kher & Shaan', bio: 'Timeless Sufi-pop and romantic Bollywood classics.', genres: ['Bollywood', 'Romantic'], monthlyListeners: 3100000, verified: true, img: '15_harmony.jpg' },
  { name: 'KK & Pritam', bio: 'Unforgettable romantic melodies reimagined with EDM textures.', genres: ['Bollywood', 'EDM'], monthlyListeners: 3850000, verified: true, img: '19_the_harmony.jpg' },
  { name: 'Muhammad Samie', bio: 'Soulful acoustic & spiritual Bollywood fusion.', genres: ['Bollywood', 'Chill'], monthlyListeners: 890000, verified: true, img: '11_acoustic_soul.jpg' },
  { name: 'Falu & Classics', bio: 'Retro Bollywood classics re-engineered for modern sound systems.', genres: ['Bollywood', 'Dubstep'], monthlyListeners: 1340000, verified: true, img: '16_retro_classics.jpg' },
];

const ALBUMS_DATA = [
  { title: 'Midnight Bollywood Techno', artistIdx: 0, year: 2025, type: 'album', genres: ['Bollywood', 'Melodic Techno'], img: '14_midnight_melodies.jpg' },
  { title: 'Club Anthem Sessions', artistIdx: 1, year: 2024, type: 'album', genres: ['Bollywood', 'Club'], img: '14_music_on.jpg' },
  { title: 'Broken Love & Reprises', artistIdx: 2, year: 2024, type: 'album', genres: ['Bollywood', 'Romantic'], img: '03_tranquility.jpg' },
  { title: 'Progressive Mashup Vault', artistIdx: 0, year: 2025, type: 'album', genres: ['Mashup', 'EDM'], img: '16_electronic_beats.jpg' },
  { title: 'Retro Reimagined', artistIdx: 7, year: 2023, type: 'album', genres: ['Bollywood', 'Dubstep'], img: '07_retro_vibes.jpg' },
  { title: 'Afterhours Romantic Mix', artistIdx: 5, year: 2025, type: 'album', genres: ['Bollywood', 'Romantic'], img: '05_dream_bigger.jpg' },
];

// [title, artistIdx, albumIdx, bpm, energy, valence, moods, genres, year, versionLabel, isrc, audioFile, coverFile]
const TRACK_SPECS = [
  ['Aaj Ki Raat (Melodic Techno)', 3, 0, 124, 84, 62, ['late-night', 'party'], ['Bollywood', 'Melodic Techno'], 2025, 'Melodic Techno Remix', 'ISRC-BOL-001', 'Aaj Ki Raat (TaBiz Melodic Techno Remix) Madhubanti Bagchi X TaBiz.mp3', '14_midnight_melodies.jpg'],
  ['Aankhon Se Tune Kya Keh Diya', 0, 5, 126, 78, 72, ['romantic', 'upbeat'], ['Bollywood', 'EDM'], 2024, 'EDM Mix', 'ISRC-BOL-002', 'Aankhon Se Tune Kya Keh Diya (TaBiz EDM Mix).mp3', '01_dreamscape.jpg'],
  ['Ae Ajnabi X Love Is Gone', 0, 3, 128, 82, 48, ['romantic', 'late-night'], ['Mashup', 'EDM'], 2025, 'Mashup Mix', 'ISRC-BOL-003', 'Ae Ajnabi X Love Is Gone (TaBiz Mashup Mix).mp3', '08_cosmic_journey.jpg'],
  ['Arabic Kuthu — Halamithi Habibo', 0, 1, 122, 90, 88, ['party', 'workout', 'upbeat'], ['Bollywood', 'Club'], 2024, 'Club Remix', 'ISRC-BOL-004', 'Arabic Kuthu - Halamithi Habibo (TaBiz Remix).mp3', '10_live_beats.jpg'],
  ['Chaar Bottle Vodka', 1, 1, 130, 94, 86, ['party', 'workout'], ['Bollywood', 'Club'], 2023, 'Party Animal Mix', 'ISRC-BOL-005', 'Chaar Bottle Vodka (TaBiz Party Animal Mix) Yo Yo Honey Singh X TaBiz.mp3', '14_music_on.jpg'],
  ['Chand Sifarish', 4, 3, 128, 86, 76, ['romantic', 'upbeat'], ['Bollywood', 'EDM'], 2025, 'Progressive House Mix', 'ISRC-BOL-006', 'Chand Sifarish (TaBiz Progressive House Mix) KSHMR X Kailash Kher X Shaan X TaBiz.mp3', '15_harmony.jpg'],
  ['Dekha Tujhe To', 0, 4, 132, 88, 65, ['late-night', 'workout'], ['Bollywood', 'EDM'], 2024, 'Cyberpunk Remix', 'ISRC-BOL-007', 'Dekha Tujhe To (Cyberpunk Remix).mp3', '12_cosmic_sounds.jpg'],
  ['Dil Ibaadat', 5, 5, 124, 76, 52, ['romantic', 'late-night'], ['Bollywood', 'Romantic'], 2024, 'Cyberpunk Remix', 'ISRC-BOL-008', 'Dil Ibaadat (TaBiz Cyberpunk Remix).mp3', '05_dream_bigger.jpg'],
  ['Jehda Nasha', 0, 3, 126, 85, 74, ['party', 'upbeat'], ['Mashup', 'EDM'], 2025, 'EDM Edition', 'ISRC-BOL-009', 'Jehda Nasha Remix (TaBiz Mashup Mix) EDM Edition.mp3', '16_electronic_beats.jpg'],
  ['Jhalak Dikhhla Jaa', 0, 1, 134, 92, 80, ['party', 'workout'], ['Bollywood', 'Club'], 2024, 'Private Party Edition', 'ISRC-BOL-010', 'Jhalak Dikhhla Jaa (TaBiz Remix) Private Party Edition.mp3', '18_electronic_beats.jpg'],
  ['Kabhi Haa Kabhi Naa X DJ Got Us', 0, 3, 126, 84, 82, ['upbeat', 'party'], ['Mashup', 'Bollywood'], 2024, 'Mashup Mix', 'ISRC-BOL-011', 'Kabhi Haa Kabhi Naa X Dj Got Is Falling In Love Again (TaBiz Mashup Mix).mp3', '02_good_vibes.jpg'],
  ['Kaho Na Kaho', 0, 0, 122, 74, 56, ['late-night', 'romantic'], ['Bollywood', 'EDM'], 2025, 'EDM Remix', 'ISRC-BOL-012', 'Kaho Na Kaho (TaBiz EDM Remix) Ft. Tasleema Nasreen Khan.mp3', '09_serenity.jpg'],
  ['KGF — Gali Gali', 0, 4, 140, 96, 70, ['workout', 'party'], ['Bollywood', 'Dubstep'], 2023, 'Dubstep Remix', 'ISRC-BOL-013', 'KGF - Gali Gali (TaBiz Dubstep Remix) TaBiz X Zomboy.mp3', '07_retro_vibes.jpg'],
  ['Kya Mujhe Pyar Hai', 5, 5, 124, 79, 54, ['romantic', 'chill'], ['Bollywood', 'Romantic'], 2025, 'Another Love Mix', 'ISRC-BOL-014', 'Kya Mujhe Pyar Hai (TaBiz Another Love Mix).mp3', '19_the_harmony.jpg'],
  ['Kyaa Baat Haii 2.0', 0, 3, 120, 82, 84, ['party', 'upbeat'], ['Mashup', 'Club'], 2024, 'Mashup Mix', 'ISRC-BOL-015', 'Kyaa Baat Haii 2.0 Remix (TaBiz Mashup Mix).mp3', '04_retro_beats.jpg'],
  ['Tera Aastan', 6, 2, 96, 58, 60, ['chill', 'romantic'], ['Bollywood', 'Chill'], 2024, 'Ambient Remix', 'ISRC-BOL-016', 'Muhmmad Samie - Tera Aastan (TaBiz Remix).mp3', '11_acoustic_soul.jpg'],
  ['Ramta Jogi', 0, 4, 128, 88, 72, ['party', 'workout'], ['Bollywood', 'EDM'], 2023, 'Club Remix', 'ISRC-BOL-017', 'Ramta Jogi (TaBiz Remix).mp3', '12_higher_dreams.jpg'],
  ['Saiyaan Ji', 1, 1, 126, 91, 83, ['party', 'club'], ['Bollywood', 'Club'], 2024, 'Club Mix', 'ISRC-BOL-018', 'Saiyaan Ji (TaBiz Club Mix) Yo Yo Honey Singh X Danny Brown X TaBiz.mp3', '10_city_lights.jpg'],
  ['Silsila Ye Chahat Ka', 2, 2, 114, 68, 46, ['romantic', 'chill'], ['Bollywood', 'Romantic'], 2025, 'Broken Love Mix', 'ISRC-BOL-019', 'Silsila Ye Chahat Ka (TaBiz Broken Love Mix) TaBiz X Shreya Ghoshal.mp3', '03_tranquility.jpg'],
  ['Dum Maro Dum (Ft. Falu)', 7, 4, 124, 83, 64, ['late-night', 'chill'], ['Bollywood', 'Melodic Techno'], 2023, 'Electronic Edit', 'ISRC-BOL-020', 'TaBiz - Dum Maro Dum (Ft. Falu).mp3', '16_retro_classics.jpg'],
  ['Tum Mile (Love Reprise)', 5, 5, 128, 80, 68, ['romantic', 'upbeat'], ['Bollywood', 'EDM'], 2025, 'EDM Edition', 'ISRC-BOL-021', 'TaBiz X Martin Garrix - Tum Mile (TaBiz Love Reprise) EDM Edition.mp3', '05_lofi_vibes.jpg'],
  ['Titliaan Warga', 0, 3, 118, 74, 58, ['chill', 'romantic'], ['Mashup', 'Bollywood'], 2024, 'Mashup Mix', 'ISRC-BOL-022', 'Titliaan Warga Remix (TaBiz Mashup Mix).mp3', '02_vibes.jpg'],
  ['Yaar Naa Miley', 1, 1, 132, 93, 78, ['workout', 'party'], ['Bollywood', 'EDM'], 2023, 'EDM Remix', 'ISRC-BOL-023', 'Yaar Naa Miley (TaBiz EDM Remix) Yo Yo Honey Singh X TaBiz.mp3', '01_music_collection.jpg'],
  ['Moscow Mashuka', 1, 1, 128, 90, 85, ['party', 'upbeat'], ['Bollywood', 'Club'], 2024, 'Club Remix', 'ISRC-BOL-024', 'Yo Yo Honey Singh - Moscow Mashuka (TaBiz Remix).mp3', '03_music_forever.jpg'],
  ['Zara Zara (Heartbeat Edition)', 2, 2, 98, 62, 50, ['romantic', 'chill', 'late-night'], ['Bollywood', 'Romantic'], 2025, 'Heartbeat Edition', 'ISRC-BOL-025', 'Zara Zara (TaBiz Erotic Love Mix) Heartbeat Edition.mp3', '09_zen_melodies.jpg'],
  // Alternate ISRC version of Track 0 to demo ISRC Duplicate Detection
  ['Aaj Ki Raat (Club Edit)', 3, 0, 126, 86, 66, ['late-night', 'party'], ['Bollywood', 'Club'], 2025, 'Club Edit', 'ISRC-BOL-001', 'Aaj Ki Raat (TaBiz Melodic Techno Remix) Madhubanti Bagchi X TaBiz.mp3', '13_chill_zone.jpg'],
];

export async function seedDatabase({ onlyIfEmpty = false, manageConnection = false } = {}) {
  if (manageConnection) await connectDB();

  if (onlyIfEmpty) {
    const existingUsers = await User.countDocuments();
    if (existingUsers > 0) {
      await Track.syncIndexes().catch(() => {});
      return false;
    }
  }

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
  await Track.collection.dropIndex('track_text').catch(() => {});
  await Track.syncIndexes();

  const passwordHash = await bcrypt.hash('demo1234', 10);
  const [alex, maya] = await User.insertMany([
    {
      username: 'alex',
      email: 'alex@resonance.app',
      displayName: 'Alex Rivera',
      passwordHash,
      avatarColor: '#3B82F6',
      preferences: { homeLayout: DEFAULT_HOME_LAYOUT, confirmQueueReplace: true, reduceMotion: false },
    },
    {
      username: 'maya',
      email: 'maya@resonance.app',
      displayName: 'Maya Chen',
      passwordHash,
      avatarColor: '#60A5FA',
      preferences: { homeLayout: DEFAULT_HOME_LAYOUT, confirmQueueReplace: true, reduceMotion: false },
    },
  ]);

  const artists = await Artist.insertMany(
    ARTISTS_DATA.map((a) => ({
      name: a.name,
      bio: a.bio,
      genres: a.genres,
      monthlyListeners: a.monthlyListeners,
      verified: a.verified,
      cover: makeCover(a.name, a.img, 'waves'),
    }))
  );

  const albums = await Album.insertMany(
    ALBUMS_DATA.map((al) => {
      const artist = artists[al.artistIdx];
      return {
        title: al.title,
        artistId: artist._id,
        artistName: artist.name,
        cover: makeCover(`${artist.name}-${al.title}`, al.img, 'disc'),
        releaseDate: new Date(Date.UTC(al.year, 4, 15)),
        type: al.type,
        genres: al.genres,
      };
    })
  );

  const albumTrackNums = new Map();
  const tracks = await Track.insertMany(
    TRACK_SPECS.map(([title, artistIdx, albumIdx, bpm, energy, valence, moods, genres, year, versionLabel, isrc, audioFile, coverFile], i) => {
      const artist = artists[artistIdx];
      const album = albums[albumIdx];
      const num = (albumTrackNums.get(albumIdx) || 0) + 1;
      albumTrackNums.set(albumIdx, num);
      return {
        title,
        artistIds: [artist._id],
        albumId: album._id,
        trackNumber: num,
        durationMs: estimateMp3DurationMs(audioFile),
        audioUrl: audioFile,
        explicit: false,
        artistNames: [artist.name],
        albumTitle: album.title,
        cover: makeCover(title, coverFile, 'disc'),
        audioFeatures: { bpm, energy, valence, danceability: Math.min(96, Math.round((energy + bpm * 0.4) * 0.65)) },
        moods,
        genres,
        language: 'Hindi',
        releaseYear: year,
        versionLabel,
        isrc,
        playCount: 120000 + ((i * 19381) % 850000),
      };
    })
  );

  // Nested Folders for Alex
  const fPos = nKeysBetween(null, null, 3);
  const bollywoodFolder = await Folder.create({ ownerId: alex._id, name: 'Bollywood Vault', parentId: null, ancestors: [], position: fPos[0], color: '#3B82F6' });
  const partyFolder = await Folder.create({ ownerId: alex._id, name: 'Club & Drive', parentId: null, ancestors: [], position: fPos[1], color: '#60A5FA' });
  const sharedFolder = await Folder.create({ ownerId: alex._id, name: 'Shared Sessions', parentId: null, ancestors: [], position: fPos[2], color: '#94A3B8' });
  const [subPos] = nKeysBetween(null, null, 1);
  const midnightFolder = await Folder.create({
    ownerId: alex._id,
    name: 'Late Night Techno',
    parentId: bollywoodFolder._id,
    ancestors: [bollywoodFolder._id],
    position: subPos,
    color: '#3B82F6',
  });

  // Tags for Alex
  const tagDefs = [
    ['bollywood', '#3B82F6'],
    ['club', '#60A5FA'],
    ['night-drive', '#94A3B8'],
    ['romantic', '#E11D48'],
    ['mashup', '#8B5CF6'],
    ['gym', '#10B981'],
  ];
  const tags = await Tag.insertMany(tagDefs.map(([name, color]) => ({ ownerId: alex._id, name, color })));
  const tagByName = Object.fromEntries(tags.map((t) => [t.name, t]));

  // Playlists for Alex (all with real cover images!)
  const pPosRoot = nKeysBetween(null, null, 3);
  const plLateNight = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Midnight Bollywood Techno',
    description: 'Deep melodic Bollywood remixes for late-night drives. Includes 1 exact & 1 ISRC duplicate to test Duplicate Guard.',
    folderId: midnightFolder._id,
    position: 'a0',
    visibility: 'public',
    cover: makeCover('Midnight Bollywood Techno', '14_midnight_melodies.jpg', 'moon'),
  });

  const plRoadtrip = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Desi Club Roadtrip',
    description: 'Collaborative session with Maya — vote tracks up or down in real time.',
    folderId: sharedFolder._id,
    position: 'a0',
    visibility: 'public',
    isCollaborative: true,
    collaborators: [{ userId: maya._id, username: maya.username, role: 'editor' }],
    cover: makeCover('Desi Club Roadtrip', '10_city_lights.jpg', 'sparkles'),
  });

  const plGym = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'High-BPM Bollywood Gym',
    description: 'Heavy bass drops, dubstep & party anthems.',
    folderId: partyFolder._id,
    position: 'a0',
    visibility: 'private',
    cover: makeCover('High-BPM Bollywood Gym', '18_electronic_beats.jpg', 'zap'),
  });

  const plRomantic = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Romantic Reprises',
    description: 'Soulful Bollywood love mashups & chill reprises.',
    folderId: null,
    position: pPosRoot[0],
    visibility: 'public',
    cover: makeCover('Romantic Reprises', '03_tranquility.jpg', 'heart'),
  });

  const plSmartLate = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Smart: Late Night (< 126 BPM)',
    description: 'Auto-updating smart playlist: mood = late-night AND BPM < 126.',
    folderId: null,
    position: pPosRoot[1],
    visibility: 'public',
    type: 'smart',
    smartRules: {
      match: 'all',
      scope: 'catalog',
      rules: [
        { field: 'mood', operator: 'is', value: 'late-night' },
        { field: 'bpm', operator: 'lt', value: 126 },
      ],
      limit: 50,
      sortBy: 'bpm',
    },
    cover: makeCover('Smart Late Night', '08_cosmic_journey.jpg', 'sparkles'),
    trackCount: tracks.filter((t) => t.moods.includes('late-night') && t.audioFeatures.bpm < 126).length,
    totalDurationMs: tracks
      .filter((t) => t.moods.includes('late-night') && t.audioFeatures.bpm < 126)
      .reduce((s, t) => s + t.durationMs, 0),
  });

  const plSmartParty = await Playlist.create({
    ownerId: alex._id,
    ownerName: alex.username,
    name: 'Smart: High Energy Party',
    description: 'Auto-updating smart playlist: energy > 82 AND BPM > 124.',
    folderId: null,
    position: pPosRoot[2],
    visibility: 'public',
    type: 'smart',
    smartRules: {
      match: 'all',
      scope: 'catalog',
      rules: [
        { field: 'energy', operator: 'gt', value: 82 },
        { field: 'bpm', operator: 'gt', value: 124 },
      ],
      limit: 50,
      sortBy: 'energy',
    },
    cover: makeCover('Smart High Energy', '16_electronic_beats.jpg', 'flame'),
    trackCount: tracks.filter((t) => t.audioFeatures.energy > 82 && t.audioFeatures.bpm > 124).length,
    totalDurationMs: tracks
      .filter((t) => t.audioFeatures.energy > 82 && t.audioFeatures.bpm > 124)
      .reduce((s, t) => s + t.durationMs, 0),
  });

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

  // 1. Midnight Bollywood Techno (includes 1 exact dup + 1 ISRC version dup)
  await populate(plLateNight, [
    { track: tracks[0], tagIds: [tagByName.bollywood._id, tagByName['night-drive']._id] },
    { track: tracks[2], tagIds: [tagByName.mashup._id] },
    { track: tracks[7], tagIds: [tagByName.romantic._id] },
    { track: tracks[11], tagIds: [tagByName['night-drive']._id] },
    { track: tracks[19], tagIds: [tagByName.bollywood._id] },
    { track: tracks[24], tagIds: [tagByName.romantic._id] },
    { track: tracks[0], tagIds: [tagByName['night-drive']._id] }, // exact duplicate
    { track: tracks[25], tagIds: [tagByName.club._id] }, // ISRC version duplicate
  ]);

  // 2. Desi Club Roadtrip (Collaborative)
  const roadtripItems = await populate(plRoadtrip, [
    { track: tracks[3], user: alex, voteScore: 2 },
    { track: tracks[4], user: maya, voteScore: 2 },
    { track: tracks[5], user: alex, voteScore: 1 },
    { track: tracks[8], user: maya, voteScore: 1 },
    { track: tracks[10], user: alex, voteScore: 0 },
    { track: tracks[14], user: maya, voteScore: 2 },
    { track: tracks[17], user: alex, voteScore: 1 },
    { track: tracks[23], user: maya, voteScore: 1 },
  ]);
  await Vote.insertMany([
    { playlistItemId: roadtripItems[0]._id, userId: alex._id, value: 1 },
    { playlistItemId: roadtripItems[0]._id, userId: maya._id, value: 1 },
    { playlistItemId: roadtripItems[1]._id, userId: alex._id, value: 1 },
  ]);

  // 3. High-BPM Bollywood Gym
  await populate(plGym, [
    tracks[4], tracks[6], tracks[9], tracks[12], tracks[16], tracks[17], tracks[22], tracks[23],
  ]);

  // 4. Romantic Reprises
  await populate(plRomantic, [
    tracks[1], tracks[2], tracks[5], tracks[7], tracks[13], tracks[15], tracks[18], tracks[20], tracks[21], tracks[24],
  ]);

  // Liked Songs (18 tracks) + saved albums/artists
  const likedTracks = tracks.slice(0, 18);
  await LibraryItem.insertMany([
    ...likedTracks.map((t, i) => ({
      userId: alex._id,
      itemType: 'track',
      itemId: t._id,
      tagIds: i % 3 === 0 ? [tagByName.bollywood._id] : i % 3 === 1 ? [tagByName.club._id] : [tagByName.romantic._id],
      savedAt: new Date(Date.now() - i * 3600_000),
    })),
    { userId: alex._id, itemType: 'album', itemId: albums[0]._id },
    { userId: alex._id, itemType: 'album', itemId: albums[1]._id },
    { userId: alex._id, itemType: 'album', itemId: albums[5]._id },
    { userId: alex._id, itemType: 'artist', itemId: artists[0]._id },
    { userId: alex._id, itemType: 'artist', itemId: artists[1]._id },
    { userId: alex._id, itemType: 'artist', itemId: artists[2]._id },
  ]);

  // Active PlaybackSession
  await PlaybackSession.create({
    userId: alex._id,
    current: { uid: 'seed-cur-1', ord: 0, track: toSnapshot(tracks[0]) },
    positionMs: 0,
    isPlaying: false,
    context: { type: 'playlist', id: String(plLateNight._id), name: plLateNight.name },
    manualQueue: [
      { uid: 'seed-mq-1', ord: 0, track: toSnapshot(tracks[5]) },
      { uid: 'seed-mq-2', ord: 1, track: toSnapshot(tracks[13]) },
    ],
    contextQueue: [
      { uid: 'seed-cq-1', ord: 1, track: toSnapshot(tracks[2]) },
      { uid: 'seed-cq-2', ord: 2, track: toSnapshot(tracks[7]) },
      { uid: 'seed-cq-3', ord: 3, track: toSnapshot(tracks[11]) },
      { uid: 'seed-cq-4', ord: 4, track: toSnapshot(tracks[19]) },
      { uid: 'seed-cq-5', ord: 5, track: toSnapshot(tracks[24]) },
    ],
    played: [],
    shuffle: false,
    repeat: 'off',
    version: 1,
  });

  // QueueHistory snapshots
  await QueueHistory.insertMany([
    {
      userId: alex._id,
      label: 'Friday night Bollywood drive',
      contextName: 'Midnight Bollywood Techno',
      reason: 'manual',
      tracks: [tracks[0], tracks[5], tracks[8], tracks[13], tracks[20]].map(toSnapshot),
      startedAt: new Date(Date.now() - 28 * 3600_000),
      endedAt: new Date(Date.now() - 26 * 3600_000),
    },
    {
      userId: alex._id,
      label: 'Cardio party mix (auto-saved)',
      contextName: 'High-BPM Bollywood Gym',
      reason: 'replaced',
      tracks: [tracks[4], tracks[12], tracks[16], tracks[22], tracks[23]].map(toSnapshot),
      startedAt: new Date(Date.now() - 10 * 3600_000),
      endedAt: new Date(Date.now() - 9 * 3600_000),
    },
  ]);

  console.log(
    `[seed] Bollywood catalog seeded! Users: alex / maya (password: demo1234) · Artists: ${artists.length} · Albums: ${albums.length} · Tracks: ${tracks.length} · Playlists: 6`
  );
  if (manageConnection) await mongoose.disconnect();
  return true;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  seedDatabase({ manageConnection: true }).catch((err) => {
    console.error('[seed] failed:', err);
    process.exit(1);
  });
}
