import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../utils/http.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { smartRulesSchema } from '../../services/smartPlaylist.service.js';
import * as c from './playlist.controller.js';

const router = Router();
router.use(requireAuth);

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const ids = z.array(objectId).min(1).max(500);
const pos = z.string().max(200).nullable().optional();

router.post(
  '/',
  validate({
    body: z.object({
      name: z.string().trim().min(1).max(100),
      description: z.string().max(300).optional(),
      folderId: objectId.nullable().optional(),
      isCollaborative: z.boolean().optional(),
      visibility: z.enum(['public', 'private']).optional(),
      trackIds: z.array(objectId).max(500).optional(),
    }),
  }),
  asyncHandler(c.createPlaylist)
);
router.post(
  '/smart',
  validate({
    body: z.object({
      name: z.string().trim().min(1).max(100),
      description: z.string().max(300).optional(),
      folderId: objectId.nullable().optional(),
      smartRules: smartRulesSchema,
    }),
  }),
  asyncHandler(c.createSmartPlaylist)
);
router.post('/smart/preview', validate({ body: z.object({ smartRules: smartRulesSchema }) }), asyncHandler(c.previewSmart));

router.get('/:id', asyncHandler(c.getPlaylist));
router.patch(
  '/:id',
  validate({
    body: z.object({
      name: z.string().trim().min(1).max(100).optional(),
      description: z.string().max(300).optional(),
      visibility: z.enum(['public', 'private']).optional(),
      isCollaborative: z.boolean().optional(),
      folderId: objectId.nullable().optional(),
      prevPosition: pos,
      nextPosition: pos,
      smartRules: smartRulesSchema.optional(),
    }),
  }),
  asyncHandler(c.updatePlaylist)
);
router.delete('/:id', asyncHandler(c.deletePlaylist));

router.get('/:id/items', asyncHandler(c.getItems));
router.post(
  '/:id/items',
  validate({ body: z.object({ trackIds: ids, onDuplicate: z.enum(['skip', 'add']).optional() }) }),
  asyncHandler(c.addItems)
);
router.patch(
  '/:id/items/reorder',
  validate({ body: z.object({ itemId: objectId, prevPosition: pos, nextPosition: pos }) }),
  asyncHandler(c.reorderItem)
);
router.post(
  '/:id/items/bulk',
  validate({ body: z.object({ op: z.enum(['remove', 'move', 'copy']), itemIds: ids, targetPlaylistId: objectId.optional() }) }),
  asyncHandler(c.bulkItems)
);
router.get('/:id/duplicates', asyncHandler(c.getDuplicates));
router.post('/:id/dedupe', validate({ body: z.object({ itemIds: ids }) }), asyncHandler(c.dedupe));
router.post(
  '/:id/items/:itemId/vote',
  validate({ body: z.object({ value: z.union([z.literal(1), z.literal(-1), z.literal(0)]) }) }),
  asyncHandler(c.vote)
);
router.post('/:id/collaborators', validate({ body: z.object({ username: z.string().trim().min(3).max(30) }) }), asyncHandler(c.addCollaborator));
router.delete('/:id/collaborators/:userId', asyncHandler(c.removeCollaborator));

export default router;
