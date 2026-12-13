
import { Router } from 'express';
import * as controller from '../controllers/comment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requirePermission } from '../middleware/authorize.middleware.js';
import validate from '../middleware/validate.middleware.js';
import { idParam, commentSchema } from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.put(
  '/:id',
  requirePermission('tasks.write'),
  validate(idParam, 'params'),
  validate(commentSchema),
  controller.update
);

router.delete(
  '/:id',
  requirePermission('tasks.write'),
  validate(idParam, 'params'),
  controller.remove
);

export default router;

