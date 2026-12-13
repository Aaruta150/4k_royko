
import { Router } from 'express';
import * as controller from '../controllers/task.controller.js';
import * as commentController from '../controllers/comment.controller.js';
import * as attachmentController from '../controllers/attachment.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requirePermission } from '../middleware/authorize.middleware.js';
import validate from '../middleware/validate.middleware.js';
import upload from '../middleware/upload.middleware.js';
import { idParam, taskSchema, commentSchema } from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.post('/', requirePermission('tasks.write'), validate(taskSchema), controller.create);
router.get('/', requirePermission('tasks.read'), controller.list);
router.get('/:id', requirePermission('tasks.read'), validate(idParam, 'params'), controller.get);
router.put('/:id', requirePermission('tasks.write'), validate(idParam, 'params'), validate(taskSchema.partial().omit({ projectId: true })), controller.update);
router.delete('/:id', requirePermission('tasks.write'), validate(idParam, 'params'), controller.remove);

router.post('/:id/comments', requirePermission('tasks.write'), validate(idParam, 'params'), validate(commentSchema), commentController.create);
router.get('/:id/comments', requirePermission('tasks.read'), validate(idParam, 'params'), commentController.list);

router.post('/:id/attachments', requirePermission('files.manage'), validate(idParam, 'params'), upload.single('file'), attachmentController.create);
router.post('/:id/attachments/batch', requirePermission('files.manage'), validate(idParam, 'params'), upload.array('files', Number(process.env.MAX_FILES) || 10), attachmentController.create);
router.get('/:id/attachments', requirePermission('files.manage'), validate(idParam, 'params'), attachmentController.list);

export default router;
