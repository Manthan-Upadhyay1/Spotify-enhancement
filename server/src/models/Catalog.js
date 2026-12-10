import mongoose from 'mongoose';
import { coverSchema } from './shared.js';

const { Schema } = mongoose;

const artistSchema = new Schema(
  {
    name: { type: String, required: true, index: true },
    bio: String,
    cover: coverSchema,
    genres: [String],
    monthlyListeners: { type: Number, default: 0 },
    verified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const albumSchema = new Schema(
  {
    title: { type: String, required: true },
    artistId: { type: Schema.Types.ObjectId, ref: 'Artist', index: true },
    artistName: String, // denormalized
    cover: coverSchema,
    releaseDate: Date,
    type: { type: String, enum: ['album', 'single', 'ep'], default: 'album' },
    genres: [String],
  },
  { timestamps: true }
);

const trackSchema = new Schema(
  {
    title: { type: String, required: true },
    artistIds: [{ type: Schema.Types.ObjectId, ref: 'Artist' }],
    albumId: { type: Schema.Types.ObjectId, ref: 'Album', index: true },
    trackNumber: Number,
    durationMs: Number,
    audioUrl: String,
    explicit: { type: Boolean, default: false },
    // Denormalized display fields → no populate needed when rendering long lists
    artistNames: [String],
    albumTitle: String,
    cover: coverSchema,
    // Discovery metadata (smart playlists + advanced search)
    audioFeatures: {
      bpm: Number,
      energy: Number, // 0-100
      valence: Number, // 0-100
      danceability: Number, // 0-100
    },
    moods: [String],
    genres: [String],
    language: String,
    releaseYear: Number,
    versionLabel: String, // e.g. "Single", "Album Version", "Live"
    isrc: { type: String, index: true }, // shared across versions → "possible duplicate"
    playCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

trackSchema.index(
  { title: 'text', artistNames: 'text', albumTitle: 'text' },
  { weights: { title: 5, artistNames: 3, albumTitle: 1 }, name: 'track_text', language_override: 'textLang' }
);
trackSchema.index({ moods: 1, releaseYear: 1 });
trackSchema.index({ 'audioFeatures.bpm': 1 });

export const Artist = mongoose.model('Artist', artistSchema);
export const Album = mongoose.model('Album', albumSchema);
export const Track = mongoose.model('Track', trackSchema);
