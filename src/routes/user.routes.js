import { Router } from 'express';
const router = Router();
import * as controller from '../controllers/user.controller.js';
import {  authenticate, requireAdmin  } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.middleware.js';
import { idParam, userUpdateSchema, roleSchema, permissionsSchema } from '../validators/schemas.js';

router.use(authenticate);
router.get('/', controller.list);
router.get('/:id', validate(idParam, 'params'), controller.get);
router.put('/:id', validate(idParam, 'params'), validate(userUpdateSchema), controller.update);
router.delete('/:id', validate(idParam, 'params'), controller.remove);
router.patch('/:id/role', requireAdmin, validate(idParam, 'params'), validate(roleSchema), controller.changeRole);
router.get('/:id/permissions', requireAdmin, validate(idParam, 'params'), controller.getPermissions);
router.put('/:id/permissions', requireAdmin, validate(idParam, 'params'), validate(permissionsSchema), controller.setPermissions);

export default router;
