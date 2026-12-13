import { prisma } from '../db.js';
import httpError from '../utils/httpError.js';

const DEFAULT_PERMISSIONS = {
  USER: new Set(['projects.read', 'projects.write', 'tasks.read', 'tasks.write', 'files.manage']),
  MODERATOR: new Set(['projects.read', 'projects.write', 'tasks.read', 'tasks.write', 'files.manage', 'users.manage']),
  ADMIN: new Set(['projects.read', 'projects.write', 'tasks.read', 'tasks.write', 'files.manage', 'users.manage'])
};

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(httpError(401, 'Потрібна авторизація'));
    if (!roles.includes(req.user.role)) return next(httpError(403, 'Недостатньо прав'));
    next();
  };
}

export function requirePermission(permissionKey) {
  return async (req, res, next) => {
    if (!req.user) return next(httpError(401, 'Потрібна авторизація'));
    const assigned = await prisma.rolePermission.findMany({ where: { userId: req.user.id }, include: { permission: true } });
    if (assigned.length > 0) {
      if (!assigned.some(item => item.permission.key === permissionKey)) return next(httpError(403, 'Недостатньо прав для цієї операції'));
      return next();
    }
    if (DEFAULT_PERMISSIONS[req.user.role]?.has(permissionKey)) return next();
    next(httpError(403, 'Недостатньо прав для цієї операції'));
  };
}
