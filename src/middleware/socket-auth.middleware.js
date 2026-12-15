import { verifyAccessToken } from '../utils/jwt.js';
import { prisma } from '../db.js';

export async function authenticateSocket(socket, next) {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('Потрібна авторизація'));
    }

    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        twoFactorEnabled: true
      }
    });

    if (!user) {
      return next(new Error('Користувача не знайдено'));
    }

    socket.user = user;
    next();
  } catch {
    next(new Error('Недійсний або прострочений токен'));
  }
}
