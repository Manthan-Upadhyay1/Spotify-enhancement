import mongoose from 'mongoose';
import { trackSnapshotSchema } from './shared.js';

const { Schema } = mongoose;

const queueItemSchema = new Schema(
  {
    uid: { type: String, required: true }, // unique per queue entry (same track can repeat)
    ord: Number, // original order inside the context (for un-shuffle)
    track: trackSnapshotSchema,
  },
  { _id: false }
);

/* One active playback session per user — synced across devices over Socket.io. */
const playbackSessionSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    activeDeviceId: { type: String, default: null },
    devices: [
      {
        deviceId: String,
        name: String,
        type: { type: String, default: 'web' },
        lastSeen: Date,
        _id: false,
      },
    ],
    current: { type: queueItemSchema, default: null },
    positionMs: { type: Number, default: 0 },
    isPlaying: { type: Boolean, default: false },
    context: {
      type: { type: String, default: null }, // playlist | album | artist | liked | search | smart | history
      id: { type: String, default: null },
      name: { type: String, default: null },
    },
    manualQueue: { type: [queueItemSchema], default: [] }, // "Up next" — user-added
    contextQueue: { type: [queueItemSchema], default: [] }, // "Next from <context>"
    played: { type: [queueItemSchema], default: [] }, // recently played in this session (capped)
    shuffle: { type: Boolean, default: false },
    repeat: { type: String, enum: ['off', 'context', 'track'], default: 'off' },
    version: { type: Number, default: 0 }, // optimistic concurrency for multi-device edits
  },
  { timestamps: true }
);

/* Snapshots of past listening sessions (restorable). Auto-expire after 60 days. */
const queueHistorySchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  label: String,
  contextName: String,
  reason: { type: String, enum: ['replaced', 'cleared', 'manual'], default: 'manual' },
  tracks: { type: [trackSnapshotSchema], default: [] },
  startedAt: Date,
  endedAt: { type: Date, default: Date.now },
});
queueHistorySchema.index({ endedAt: 1 }, { expireAfterSeconds: 60 * 24 * 3600 });

/* Listening events → MongoDB time-series collection. */
const listeningHistorySchema = new Schema(
  {
    timestamp: { type: Date, required: true },
    meta: {
      userId: { type: Schema.Types.ObjectId, required: true },
      trackId: { type: Schema.Types.ObjectId, required: true },
    },
    msPlayed: Number,
    source: String,
    contextId: String,
  },
  {
    timeseries: { timeField: 'timestamp', metaField: 'meta', granularity: 'minutes' },
    expireAfterSeconds: 365 * 24 * 3600,
  }
);

/* Undo log: each destructive action stores the data needed to reverse it. TTL = 24h. */
const actionLogSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  actionType: {
    type: String,
    enum: ['REMOVE_ITEMS', 'MOVE_ITEMS', 'COPY_ITEMS', 'ADD_ITEMS', 'REORDER', 'DELETE_PLAYLIST', 'UNLIKE_TRACKS', 'DEDUPE'],
    required: true,
  },
  targetId: Schema.Types.ObjectId,
  summary: String,
  payload: Schema.Types.Mixed,
  status: { type: String, enum: ['applied', 'undone'], default: 'applied' },
  createdAt: { type: Date, default: Date.now },
});
actionLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 3600 });

export const PlaybackSession = mongoose.model('PlaybackSession', playbackSessionSchema);
export const QueueHistory = mongoose.model('QueueHistory', queueHistorySchema);
export const ListeningHistory = mongoose.model('ListeningHistory', listeningHistorySchema);
export const ActionLog = mongoose.model('ActionLog', actionLogSchema);
