import { Router } from 'express';
import * as controller from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import validate from '../middleware/validate.middleware.js';
import { registerSchema, loginSchema, refreshSchema, passwordChangeSchema, resetRequestSchema, resetSchema, twoFactorSchema, disableTwoFactorSchema, googleSchema, twoFactorChallengeSchema } from '../validators/schemas.js';

const router = Router();

router.post('/register', validate(registerSchema), controller.register);
router.post('/login', validate(loginSchema), controller.login);
router.post('/refresh', validate(refreshSchema), controller.refresh);
router.post('/logout', controller.logout);
router.get('/me', authenticate, controller.me);
router.patch('/password', authenticate, validate(passwordChangeSchema), controller.changePassword);
router.post('/password/forgot', validate(resetRequestSchema), controller.requestPasswordReset);
router.post('/password/reset', validate(resetSchema), controller.resetPassword);
router.post('/2fa/setup', authenticate, controller.setupTwoFactor);
router.post('/2fa/verify', authenticate, validate(twoFactorSchema), controller.verifyTwoFactor);
router.post('/2fa/disable', authenticate, validate(disableTwoFactorSchema), controller.disableTwoFactor);
router.post('/2fa/challenge', validate(twoFactorChallengeSchema), controller.completeTwoFactor);
router.post('/oauth/google', validate(googleSchema), controller.googleOAuth);

export default router;
