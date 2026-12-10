import { Router } from 'express';
import { z } from 'zod';
import { LibraryItem, ListeningHistory, QueueHistory, Track } from '../../models/index.js';
import { ApiError, asyncHandler } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { applyQueueUpdate, getOrCreateSession, queueStateZ, snapshotZ } from '../../services/queue.service.js';
import { emitToUser } from '../../sockets/realtime.js';

const router = Router();
router.use(requireAuth);

router.get('/', asyncHandler(async (req, res) => res.json({ session: await getOrCreateSession(req.user.id) })));

/** REST fallback for queue sync (primary path is Socket.io `queue:update`). */
router.put(
  '/',
  validate({ body: z.object({ baseVersion: z.number().int().min(0), state: queueStateZ }) }),
  asyncHandler(async (req, res) => {
    const result = await applyQueueUpdate(req.user.id, req.body.baseVersion, req.body.state);
    if (!result.ok) return res.status(409).json(result);
    emitToUser(req.user.id, 'queue:sync', { version: result.version, state: req.body.state, origin: req.headers['x-device-id'] });
    return res.json(result);
  })
);

/* ───────── Queue history (restorable sessions) ───────── */
router.get(
  '/history',
  asyncHandler(async (req, res) => {
    const sessions = await QueueHistory.find({ userId: req.user.id }).sort({ endedAt: -1 }).limit(50).lean();
    res.json({ sessions });
  })
);

router.post(
  '/history',
  validate({
    body: z.object({
      label: z.string().max(120).optional(),
      contextName: z.string().max(120).nullable().optional(),
      reason: z.enum(['replaced', 'cleared', 'manual']).default('manual'),
      tracks: z.array(snapshotZ).min(1).max(500),
      startedAt: z.coerce.date().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const now = new Date();
    const label =
      req.body.label ||
      `${now.toLocaleDateString('en-US', { weekday: 'long' })} ${now.getHours() < 12 ? 'morning' : now.getHours() < 18 ? 'afternoon' : 'evening'} session`;
    const doc = await QueueHistory.create({ userId: req.user.id, ...req.body, label });
    // Keep the 50 most recent snapshots per user.
    const extra = await QueueHistory.find({ userId: req.user.id }).sort({ endedAt: -1 }).skip(50).select('_id').lean();
    if (extra.length) await QueueHistory.deleteMany({ _id: { $in: extra.map((e) => e._id) } });
    res.status(201).json({ session: doc });
  })
);

router.delete(
  '/history/:id',
  asyncHandler(async (req, res) => {
    const r = await QueueHistory.deleteOne({ _id: req.params.id, userId: req.user.id });
    if (!r.deletedCount) throw ApiError.notFound();
    res.json({ ok: true });
  })
);

/* ───────── Listening events (time-series) ───────── */
router.post(
  '/listen',
  validate({
    body: z.object({
      trackId: z.string().regex(/^[a-f\d]{24}$/i),
      msPlayed: z.number().min(0).max(3_600_000),
      source: z.string().max(20).optional(),
      contextId: z.string().max(64).nullable().optional(),
    }),
  }),
  asyncHandler(async (req, res) => {
    const { trackId, msPlayed, source, contextId } = req.body;
    await Promise.all([
      ListeningHistory.create({ timestamp: new Date(), meta: { userId: req.user.id, trackId }, msPlayed, source, contextId }),
      Track.updateOne({ _id: trackId }, { $inc: { playCount: 1 } }),
      LibraryItem.updateOne({ userId: req.user.id, itemType: 'track', itemId: trackId }, { $set: { lastPlayedAt: new Date() } }),
    ]);
    res.status(201).json({ ok: true });
  })
);

export default router;
