import { Router } from 'express';
import * as controller from '../controllers/project.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requirePermission } from '../middleware/authorize.middleware.js';
import validate from '../middleware/validate.middleware.js';
import {
  idParam,
  projectSchema,
  memberSchema
} from '../validators/schemas.js';
import {
  cacheResponse,
  invalidateCache
} from '../middleware/cache.middleware.js';

const router = Router();

router.use(authenticate);

router.post(
  '/',
  requirePermission('projects.write'),
  validate(projectSchema),
  invalidateCache,
  controller.create
);

router.get(
  '/',
  requirePermission('projects.read'),
  cacheResponse('projects:list', 30),
  controller.list
);

router.get(
  '/:id',
  requirePermission('projects.read'),
  validate(idParam, 'params'),
  controller.get
);

router.put(
  '/:id',
  requirePermission('projects.write'),
  validate(idParam, 'params'),
  validate(projectSchema.partial()),
  invalidateCache,
  controller.update
);

router.delete(
  '/:id',
  requirePermission('projects.write'),
  validate(idParam, 'params'),
  invalidateCache,
  controller.remove
);

router.post(
  '/:id/members',
  requirePermission('projects.write'),
  validate(idParam, 'params'),
  validate(memberSchema),
  invalidateCache,
  controller.addMember
);

router.get(
  '/:id/members',
  requirePermission('projects.read'),
  validate(idParam, 'params'),
  controller.listMembers
);

router.delete(
  '/:id/members/:userId',
  requirePermission('projects.write'),
  invalidateCache,
  controller.removeMember
);

router.get(
  '/:id/activity',
  requirePermission('projects.read'),
  validate(idParam, 'params'),
  controller.activity
);

router.get(
  '/:id/statistics',
  requirePermission('projects.read'),
  validate(idParam, 'params'),
  controller.statistics
);

export default router;
