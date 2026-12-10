import mongoose from 'mongoose';
import { coverSchema } from './shared.js';

const { Schema } = mongoose;

/* ───────────── Folders (nested via parentId + materialized ancestors) ───────────── */
const folderSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    parentId: { type: Schema.Types.ObjectId, ref: 'Folder', default: null },
    ancestors: [{ type: Schema.Types.ObjectId, ref: 'Folder' }],
    position: { type: String, required: true }, // fractional index
    color: { type: String, default: '#A78BFA' },
  },
  { timestamps: true }
);
folderSchema.index({ ownerId: 1, parentId: 1, position: 1 });

/* ───────────── Tags ───────────── */
const tagSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, lowercase: true, maxlength: 24 },
    color: { type: String, default: '#A78BFA' },
  },
  { timestamps: true }
);
tagSchema.index({ ownerId: 1, name: 1 }, { unique: true });

/* ───────────── Playlists ───────────── */
const ruleSchema = new Schema(
  {
    field: { type: String, required: true },
    operator: { type: String, required: true },
    value: Schema.Types.Mixed,
  },
  { _id: false }
);

const playlistSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ownerName: String, // denormalized
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, maxlength: 300, default: '' },
    cover: coverSchema,
    folderId: { type: Schema.Types.ObjectId, ref: 'Folder', default: null },
    position: { type: String, required: true },
    visibility: { type: String, enum: ['public', 'private'], default: 'private' },
    type: { type: String, enum: ['normal', 'smart'], default: 'normal' },
    isCollaborative: { type: Boolean, default: false },
    collaborators: [
      {
        userId: { type: Schema.Types.ObjectId, ref: 'User' },
        username: String,
        role: { type: String, enum: ['editor', 'viewer'], default: 'editor' },
        _id: false,
      },
    ],
    smartRules: {
      match: { type: String, enum: ['all', 'any'], default: 'all' },
      scope: { type: String, enum: ['library', 'catalog'], default: 'library' },
      rules: [ruleSchema],
      limit: { type: Number, default: 100 },
      sortBy: { type: String, default: 'title' },
    },
    tagIds: [{ type: Schema.Types.ObjectId, ref: 'Tag' }],
    trackCount: { type: Number, default: 0 },
    totalDurationMs: { type: Number, default: 0 },
    version: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null }, // soft delete → undo
  },
  { timestamps: true }
);
playlistSchema.index({ ownerId: 1, folderId: 1, position: 1 });
playlistSchema.index({ 'collaborators.userId': 1 });

/* ───────────── Playlist items (separate collection: no unbounded arrays) ───────────── */
const playlistItemSchema = new Schema({
  playlistId: { type: Schema.Types.ObjectId, ref: 'Playlist', required: true },
  trackId: { type: Schema.Types.ObjectId, ref: 'Track', required: true },
  addedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  addedByName: String,
  addedAt: { type: Date, default: Date.now },
  position: { type: String, required: true }, // fractional index → O(1) reorder
  tagIds: [{ type: Schema.Types.ObjectId, ref: 'Tag' }],
  voteScore: { type: Number, default: 0 },
  deletedAt: { type: Date, default: null },
});
playlistItemSchema.index({ playlistId: 1, deletedAt: 1, position: 1 });
playlistItemSchema.index({ playlistId: 1, trackId: 1 });

/* ───────────── Votes (collaborative playlists) ───────────── */
const voteSchema = new Schema({
  playlistItemId: { type: Schema.Types.ObjectId, ref: 'PlaylistItem', required: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  value: { type: Number, enum: [1, -1], required: true },
});
voteSchema.index({ playlistItemId: 1, userId: 1 }, { unique: true });

/* ───────────── Library items (Liked songs, saved albums/artists/playlists) ───────────── */
const libraryItemSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  itemType: { type: String, enum: ['track', 'album', 'artist', 'playlist'], required: true },
  itemId: { type: Schema.Types.ObjectId, required: true },
  tagIds: [{ type: Schema.Types.ObjectId, ref: 'Tag' }],
  pinned: { type: Boolean, default: false },
  savedAt: { type: Date, default: Date.now },
  lastPlayedAt: Date,
});
libraryItemSchema.index({ userId: 1, itemType: 1, itemId: 1 }, { unique: true });
libraryItemSchema.index({ userId: 1, itemType: 1, savedAt: -1 });
libraryItemSchema.index({ userId: 1, tagIds: 1 });

export const Folder = mongoose.model('Folder', folderSchema);
export const Tag = mongoose.model('Tag', tagSchema);
export const Playlist = mongoose.model('Playlist', playlistSchema);
export const PlaylistItem = mongoose.model('PlaylistItem', playlistItemSchema);
export const Vote = mongoose.model('Vote', voteSchema);
export const LibraryItem = mongoose.model('LibraryItem', libraryItemSchema);
