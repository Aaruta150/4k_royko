import { Router } from 'express';
import * as controller from '../controllers/attachment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requirePermission } from '../middleware/authorize.middleware.js';
import upload from '../middleware/upload.middleware.js';
import validate from '../middleware/validate.middleware.js';
import { idParam } from '../validators/schemas.js';

const router = Router();
router.use(authenticate);
router.get('/:id/download', requirePermission('files.manage'), validate(idParam, 'params'), controller.download);
router.put('/:id', requirePermission('files.manage'), validate(idParam, 'params'), upload.single('file'), controller.update);
router.delete('/:id', requirePermission('files.manage'), validate(idParam, 'params'), controller.remove);
export default router;
