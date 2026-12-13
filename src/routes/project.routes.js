import { Router } from 'express';
const router = Router();
import * as controller from '../controllers/project.controller.js';
import {  authenticate  } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.middleware.js';
import { requirePermission } from '../middleware/authorize.middleware.js';
import {  idParam, projectSchema, memberSchema  } from '../validators/schemas.js';

router.use(authenticate);
router.post('/', requirePermission('projects.write'), validate(projectSchema), controller.create);
router.get('/', requirePermission('projects.read'), controller.list);
router.get('/:id', requirePermission('projects.read'), validate(idParam, 'params'), controller.get);
router.put('/:id', requirePermission('projects.write'), validate(idParam, 'params'), validate(projectSchema.partial()), controller.update);
router.delete('/:id', requirePermission('projects.write'), validate(idParam, 'params'), controller.remove);
router.post('/:id/members', requirePermission('projects.write'), validate(idParam, 'params'), validate(memberSchema), controller.addMember);
router.get('/:id/members', requirePermission('projects.read'), validate(idParam, 'params'), controller.listMembers);
router.delete('/:id/members/:userId', requirePermission('projects.write'), controller.removeMember);
router.get('/:id/activity', requirePermission('projects.read'), validate(idParam, 'params'), controller.activity);
router.get('/:id/statistics', requirePermission('projects.read'), validate(idParam, 'params'), controller.statistics);

export default router;
