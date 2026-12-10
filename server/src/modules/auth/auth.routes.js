import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { asyncHandler } from '../../utils/http.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth } from '../../middleware/auth.js';
import * as c from './auth.controller.js';

const router = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false });

const registerSchema = z.object({
  username: z.string().trim().min(3).max(30).regex(/^[a-zA-Z0-9_.]+$/, 'Letters, numbers, _ and . only'),
  email: z.string().trim().email(),
  password: z.string().min(6).max(100),
  displayName: z.string().trim().max(50).optional(),
});
const loginSchema = z.object({ identifier: z.string().trim().min(1), password: z.string().min(1) });
const prefsSchema = z
  .object({
    homeLayout: z.array(z.object({ key: z.string().max(40), visible: z.boolean() })).max(20),
    confirmQueueReplace: z.boolean(),
    reduceMotion: z.boolean(),
  })
  .partial();

router.post('/register', authLimiter, validate({ body: registerSchema }), asyncHandler(c.register));
router.post('/login', authLimiter, validate({ body: loginSchema }), asyncHandler(c.login));
router.post('/refresh', asyncHandler(c.refresh));
router.post('/logout', asyncHandler(c.logout));
router.get('/me', requireAuth, asyncHandler(c.me));
router.patch('/preferences', requireAuth, validate({ body: prefsSchema }), asyncHandler(c.updatePreferences));

export default router;
