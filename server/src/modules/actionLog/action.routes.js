import { Router } from 'express';
import { ActionLog } from '../../models/index.js';
import { asyncHandler } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { undoAction } from '../../services/playlist.service.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const actions = await ActionLog.find({ userId: req.user.id }).sort({ createdAt: -1 }).limit(20).select('-payload').lean();
    res.json({ actions });
  })
);

router.post(
  '/:id/undo',
  asyncHandler(async (req, res) => {
    const result = await undoAction(req.user.id, req.params.id);
    res.json({ ok: true, ...result });
  })
);

export default router;
