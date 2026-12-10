import mongoose from 'mongoose';

const { Schema } = mongoose;

/** Reusable sub-schema: cover artwork (imageUrl + gradient fallback). */
export const coverSchema = new Schema(
  {
    from: String,
    to: String,
    glyph: { type: String, default: 'disc' },
    imageUrl: String,
  },
  { _id: false }
);

/** Compact track snapshot embedded in queue documents (denormalized for fast sync). */
export const trackSnapshotSchema = new Schema(
  {
    _id: Schema.Types.ObjectId,
    title: String,
    artistNames: [String],
    artistIds: [Schema.Types.ObjectId],
    albumId: Schema.Types.ObjectId,
    albumTitle: String,
    durationMs: Number,
    audioUrl: String,
    explicit: Boolean,
    cover: coverSchema,
  },
  { _id: false }
);
