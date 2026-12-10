import { z } from 'zod';
import { PlaybackSession } from '../models/index.js';

const coverZ = z
  .object({
    from: z.string().max(20),
    to: z.string().max(20),
    glyph: z.string().max(20).optional(),
    imageUrl: z.string().max(500).nullable().optional(),
  })
  .partial()
  .nullable()
  .optional();
export const snapshotZ = z.object({
  _id: z.string().regex(/^[a-f\d]{24}$/i),
  title: z.string().max(200),
  artistNames: z.array(z.string().max(100)).max(10).optional(),
  artistIds: z.array(z.string()).max(10).optional(),
  albumId: z.string().nullable().optional(),
  albumTitle: z.string().max(200).nullable().optional(),
  durationMs: z.number().nullable().optional(),
  audioUrl: z.string().max(500).nullable().optional(),
  explicit: z.boolean().nullable().optional(),
  cover: coverZ,
});
const itemZ = z.object({ uid: z.string().max(64), ord: z.number().nullable().optional(), track: snapshotZ });

export const queueStateZ = z
  .object({
    current: itemZ.nullable(),
    context: z.object({ type: z.string().max(20).nullable(), id: z.string().max(64).nullable(), name: z.string().max(120).nullable() }),
    manualQueue: z.array(itemZ).max(500),
    contextQueue: z.array(itemZ).max(1000),
    played: z.array(itemZ).max(100),
    shuffle: z.boolean(),
    repeat: z.enum(['off', 'context', 'track']),
  })
  .partial();

export async function getOrCreateSession(userId) {
  let s = await PlaybackSession.findOne({ userId }).lean();
  if (!s) s = (await PlaybackSession.create({ userId })).toObject();
  return s;
}

/**
 * Optimistic concurrency: the update only applies when the client's baseVersion
 * matches the stored version. Otherwise the caller receives the latest state (conflict).
 */
export async function applyQueueUpdate(userId, baseVersion, state) {
  const updated = await PlaybackSession.findOneAndUpdate(
    { userId, version: baseVersion },
    { $set: state, $inc: { version: 1 } },
    { new: true, lean: true }
  );
  if (updated) return { ok: true, version: updated.version };
  const latest = await getOrCreateSession(userId);
  return { ok: false, conflict: true, session: latest };
}
