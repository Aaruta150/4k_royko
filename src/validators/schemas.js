import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive() });
export const registerSchema = z.object({ name: z.string().trim().min(2).max(100), email: z.email().transform(v => v.toLowerCase()), password: z.string().min(8).max(128) });
export const loginSchema = z.object({ email: z.email().transform(v => v.toLowerCase()), password: z.string().min(1), twoFactorCode: z.string().optional() });
export const refreshSchema = z.object({ refreshToken: z.string().min(20) });
export const passwordChangeSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(8).max(128) });
export const resetRequestSchema = z.object({ email: z.email().transform(v => v.toLowerCase()) });
export const resetSchema = z.object({ token: z.string().min(20), password: z.string().min(8).max(128) });
export const twoFactorSchema = z.object({ code: z.string().length(6) });
export const disableTwoFactorSchema = z.object({ password: z.string().min(1), code: z.string().length(6) });
export const googleSchema = z.object({ idToken: z.string().min(20) });
export const projectSchema = z.object({ name: z.string().trim().min(2).max(120), description: z.string().max(3000).optional().nullable(), status: z.enum(['ACTIVE', 'COMPLETED', 'ARCHIVED']).optional() });
export const taskSchema = z.object({ title: z.string().trim().min(2).max(160), description: z.string().max(5000).optional().nullable(), status: z.enum(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']).optional(), priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(), dueDate: z.iso.datetime().optional().nullable(), projectId: z.coerce.number().int().positive(), assigneeId: z.coerce.number().int().positive().optional().nullable() });
export const commentSchema = z.object({ content: z.string().trim().min(1).max(2000) });
export const memberSchema = z.object({ userId: z.coerce.number().int().positive(), role: z.enum(['MANAGER', 'MEMBER']).optional() });
export const userUpdateSchema = z.object({ name: z.string().trim().min(2).max(100).optional(), email: z.email().transform(v => v.toLowerCase()).optional() }).refine(data => Object.keys(data).length > 0);
export const roleSchema = z.object({ role: z.enum(['ADMIN', 'MODERATOR', 'USER']) });

export const permissionsSchema = z.object({ permissions: z.array(z.string().min(1)).max(50) });

export const twoFactorChallengeSchema = z.object({ challengeToken: z.string().min(20), code: z.string().length(6) });
