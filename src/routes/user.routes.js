import { Router } from 'express';
import * as controller from '../controllers/user.controller.js';
import {
  authenticate,
  requireAdmin
} from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.middleware.js';
import {
  idParam,
  userUpdateSchema,
  roleSchema,
  permissionsSchema
} from '../validators/schemas.js';
import {
  cacheResponse,
  invalidateCache
} from '../middleware/cache.middleware.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  cacheResponse('users:list', 30),
  controller.list
);

router.get(
  '/:id',
  validate(idParam, 'params'),
  controller.get
);

router.put(
  '/:id',
  validate(idParam, 'params'),
  validate(userUpdateSchema),
  invalidateCache,
  controller.update
);

router.delete(
  '/:id',
  validate(idParam, 'params'),
  invalidateCache,
  controller.remove
);

router.patch(
  '/:id/role',
  requireAdmin,
  validate(idParam, 'params'),
  validate(roleSchema),
  invalidateCache,
  controller.changeRole
);

router.get(
  '/:id/permissions',
  requireAdmin,
  validate(idParam, 'params'),
  controller.getPermissions
);

router.put(
  '/:id/permissions',
  requireAdmin,
  validate(idParam, 'params'),
  validate(permissionsSchema),
  invalidateCache,
  controller.setPermissions
);

export default router;
