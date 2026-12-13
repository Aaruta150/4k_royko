import { verifyAccessToken } from '../utils/jwt.js';
import { prisma } from '../db.js';
import httpError from '../utils/httpError.js';

export async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(httpError(401, 'Потрібна авторизація'));
  try {
    const payload = verifyAccessToken(header.slice(7));
    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, name: true, email: true, role: true, twoFactorEnabled: true }
    });
    if (!user) return next(httpError(401, 'Користувача не знайдено'));
    req.user = user;
    next();
  } catch {
    next(httpError(401, 'Недійсний або прострочений токен'));
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'ADMIN') return next(httpError(403, 'Недостатньо прав'));
  next();
}
