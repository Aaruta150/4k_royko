import { prisma } from '../db.js';

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function auditRequests(req, res, next) {
  res.on('finish', () => {
    if (!MUTATING.has(req.method) || req.originalUrl.startsWith('/api/auth/password/')) return;
    const userId = req.user?.id;
    if (!userId) return;
    prisma.securityLog.create({
      data: {
        userId,
        action: 'HTTP_REQUEST',
        details: { method: req.method, path: req.originalUrl, statusCode: res.statusCode, ip: req.ip }
      }
    }).catch(error => console.error('Audit log failure:', error.message));
  });
  next();
}
