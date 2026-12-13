import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { OAuth2Client } from 'google-auth-library';
import { authenticator } from '@otplib/v12-adapter';
import QRCode from 'qrcode';
import { prisma } from '../db.js';
import { hashPassword, comparePassword, isLegacyPasswordHash } from '../utils/password.js';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/jwt.js';
import { createOpaqueToken, hashToken } from '../utils/password-reset.js';
import { sendPasswordResetEmail } from './email.service.js';
import httpError from '../utils/httpError.js';
import { logSecurityEvent } from '../utils/activity.js';

const safeUser = user => ({
  id: user.id, name: user.name, email: user.email, role: user.role,
  createdAt: user.createdAt, twoFactorEnabled: user.twoFactorEnabled
});

async function issueTokens(user) {
  const accessToken = generateAccessToken(user.id, user.role);
  const refreshToken = generateRefreshToken(user.id);
  const { exp } = verifyRefreshToken(refreshToken);
  await prisma.refreshToken.create({
    data: { tokenHash: hashToken(refreshToken), userId: user.id, expiresAt: new Date(exp * 1000) }
  });
  return { accessToken, refreshToken };
}

export async function register(data) {
  const email = data.email.trim().toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) throw httpError(409, 'Користувач із такою електронною поштою вже існує');
  const user = await prisma.user.create({
    data: { name: data.name.trim(), email, password: await hashPassword(data.password) }
  });
  await logSecurityEvent({ action: 'USER_REGISTERED', userId: user.id });
  return { user: safeUser(user), tokens: await issueTokens(user) };
}

export async function login(data) {
  const email = data.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await comparePassword(data.password, user.password))) throw httpError(401, 'Неправильна електронна пошта або пароль');
  if (isLegacyPasswordHash(user.password)) {
    user.password = await hashPassword(data.password);
    await prisma.user.update({ where: { id: user.id }, data: { password: user.password } });
  }
  if (user.twoFactorEnabled) {
    if (!data.twoFactorCode) return { requiresTwoFactor: true, challengeToken: jwt.sign({ userId: user.id, type: '2fa' }, process.env.JWT_SECRET, { expiresIn: '5m' }) };
    if (!authenticator.check(data.twoFactorCode, user.twoFactorSecret)) throw httpError(401, 'Неправильний код двофакторної автентифікації');
  }
  await logSecurityEvent({ action: 'USER_LOGIN', userId: user.id });
  return { user: safeUser(user), tokens: await issueTokens(user) };
}

export async function refreshTokens(token) {
  let payload;
  try { payload = verifyRefreshToken(token); } catch { throw httpError(401, 'Недійсний refresh-токен'); }
  const stored = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) }, include: { user: true } });
  if (!stored || stored.revokedAt || stored.expiresAt <= new Date()) {
    if (stored) await prisma.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    throw httpError(401, 'Недійсний або відкликаний refresh-токен');
  }
  const nextTokens = await prisma.$transaction(async tx => {
    const revoked = await tx.refreshToken.updateMany({ where: { id: stored.id, revokedAt: null }, data: { revokedAt: new Date() } });
    if (revoked.count !== 1) throw httpError(401, 'Refresh-токен уже використано');
    const accessToken = generateAccessToken(stored.user.id, stored.user.role);
    const refreshToken = generateRefreshToken(stored.user.id);
    const { exp } = verifyRefreshToken(refreshToken);
    await tx.refreshToken.create({ data: { tokenHash: hashToken(refreshToken), userId: stored.user.id, expiresAt: new Date(exp * 1000) } });
    return { accessToken, refreshToken };
  });
  return { tokens: nextTokens };
}

export async function logout(token) {
  if (!token) return;
  const result = await prisma.refreshToken.updateMany({ where: { tokenHash: hashToken(token), revokedAt: null }, data: { revokedAt: new Date() } });
  if (result.count) {
    const record = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) } });
    await logSecurityEvent({ action: 'USER_LOGOUT', userId: record?.userId });
  }
}

export async function changePassword(userId, currentPassword, newPassword) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await comparePassword(currentPassword, user.password))) throw httpError(400, 'Поточний пароль неправильний');
  await prisma.user.update({ where: { id: userId }, data: { password: await hashPassword(newPassword) } });
  await prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
  await logSecurityEvent({ action: 'PASSWORD_CHANGED', userId });
  return { message: 'Пароль успішно змінено. Увійдіть повторно.' };
}

export async function requestPasswordReset(email) {
  const user = await prisma.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user) return { message: 'Якщо обліковий запис існує, інструкцію надіслано на email.' };
  const token = createOpaqueToken();
  await prisma.passwordResetToken.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } });
  await prisma.passwordResetToken.create({ data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + 30 * 60 * 1000) } });
  const delivery = await sendPasswordResetEmail(user.email, token);
  return { message: 'Якщо обліковий запис існує, інструкцію надіслано на email.', ...delivery };
}

export async function resetPassword(token, password) {
  const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || record.usedAt || record.expiresAt < new Date()) throw httpError(400, 'Посилання недійсне або прострочене');
  await prisma.$transaction([
    prisma.user.update({ where: { id: record.userId }, data: { password: await hashPassword(password) } }),
    prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    prisma.refreshToken.updateMany({ where: { userId: record.userId, revokedAt: null }, data: { revokedAt: new Date() } })
  ]);
  await logSecurityEvent({ action: 'PASSWORD_RESET', userId: record.userId });
  return { message: 'Пароль змінено. Увійдіть із новим паролем.' };
}

export async function setupTwoFactor(userId) {
  const secret = authenticator.generateSecret();
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const otpauth = authenticator.keyuri(user.email, process.env.TOTP_ISSUER || 'TaskFlow', secret);
  await prisma.user.update({ where: { id: userId }, data: { twoFactorSecret: secret, twoFactorEnabled: false } });
  return { secret, qrCode: await QRCode.toDataURL(otpauth) };
}

export async function verifyTwoFactor(userId, code) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user?.twoFactorSecret || !authenticator.check(code, user.twoFactorSecret)) throw httpError(400, 'Неправильний код підтвердження');
  await prisma.user.update({ where: { id: userId }, data: { twoFactorEnabled: true } });
  await logSecurityEvent({ action: 'TWO_FACTOR_ENABLED', userId });
  return { message: 'Двофакторну автентифікацію увімкнено' };
}

export async function disableTwoFactor(userId, password, code) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !(await comparePassword(password, user.password)) || !authenticator.check(code, user.twoFactorSecret || '')) throw httpError(400, 'Не вдалося підтвердити особу');
  await prisma.user.update({ where: { id: userId }, data: { twoFactorSecret: null, twoFactorEnabled: false } });
  await logSecurityEvent({ action: 'TWO_FACTOR_DISABLED', userId });
  return { message: 'Двофакторну автентифікацію вимкнено' };
}

export async function completeTwoFactorChallenge(challengeToken, code) {
  let payload;
  try { payload = jwt.verify(challengeToken, process.env.JWT_SECRET); } catch { throw httpError(401, 'Challenge недійсний або прострочений'); }
  if (payload.type !== '2fa' || !payload.userId) throw httpError(401, 'Недійсний challenge');
  const user = await prisma.user.findUnique({ where: { id: payload.userId } });
  if (!user?.twoFactorEnabled || !authenticator.check(code, user.twoFactorSecret)) throw httpError(401, 'Неправильний код двофакторної автентифікації');
  return { user: safeUser(user), tokens: await issueTokens(user) };
}

export async function googleOAuth(idToken) {
  if (!process.env.GOOGLE_CLIENT_ID) throw httpError(503, 'Google OAuth не налаштовано');
  const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
  console.log('[GOOGLE OAUTH] Client ID із .env:', process.env.GOOGLE_CLIENT_ID);
  const ticket = await client.verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID });
  const payload = ticket.getPayload();
  if (!payload?.email || !payload.email_verified) throw httpError(401, 'Google не підтвердив адресу електронної пошти');
  const account = await prisma.oAuthAccount.findUnique({ where: { provider_providerAccountId: { provider: 'GOOGLE', providerAccountId: payload.sub } }, include: { user: true } });
  let user = account?.user;
  if (!user) {
    user = await prisma.user.findUnique({ where: { email: payload.email.toLowerCase() } });
    if (!user) user = await prisma.user.create({ data: { email: payload.email.toLowerCase(), name: payload.name || payload.email.split('@')[0], password: await hashPassword(randomBytes(48).toString('hex')) } });
    await prisma.oAuthAccount.create({ data: { provider: 'GOOGLE', providerAccountId: payload.sub, userId: user.id } });
  }
  await logSecurityEvent({ action: 'OAUTH_LOGIN_GOOGLE', userId: user.id });
  if (user.twoFactorEnabled) return { requiresTwoFactor: true, challengeToken: jwt.sign({ userId: user.id, type: '2fa' }, process.env.JWT_SECRET, { expiresIn: '5m' }) };
  return { user: safeUser(user), tokens: await issueTokens(user) };
}
