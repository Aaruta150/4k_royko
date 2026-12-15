import { Router } from 'express';
import * as controller from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.middleware.js';
import { idParam } from '../validators/schemas.js';

const router = Router();

router.use(authenticate);

router.get('/', controller.list);
router.patch('/read-all', controller.markAllAsRead);
router.patch('/:id/read', validate(idParam, 'params'), controller.markAsRead);

export default router;
