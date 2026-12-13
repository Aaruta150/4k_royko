import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';

export function generateAccessToken(userId, role) {
  return jwt.sign({ userId, role, type: 'access' }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '15m' });
}

export function generateRefreshToken(userId) {
  return jwt.sign({ userId, jti: randomUUID(), type: 'refresh' }, process.env.REFRESH_TOKEN_SECRET, { expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d' });
}

export function verifyAccessToken(token) {
  const payload = jwt.verify(token, process.env.JWT_SECRET);
  if (payload.type !== 'access') throw new Error('Invalid token type');
  return payload;
}

export function verifyRefreshToken(token) {
  const payload = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
  if (payload.type !== 'refresh') throw new Error('Invalid token type');
  return payload;
}
