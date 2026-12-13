import * as authService from '../services/auth.service.js';

export async function register(req, res) {
  res.status(201).json(await authService.register(req.body));
}

export async function login(req, res) {
  res.json(await authService.login(req.body));
}

export async function refresh(req, res) {
  res.json(await authService.refreshTokens(req.body.refreshToken));
}

export async function logout(req, res) {
  await authService.logout(req.body.refreshToken);
  res.status(204).end();
}

export async function me(req, res) {
  res.json({ user: req.user });
}

export async function changePassword(req, res) {
  res.json(await authService.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword));
}

export async function requestPasswordReset(req, res) {
  res.json(await authService.requestPasswordReset(req.body.email));
}

export async function resetPassword(req, res) {
  res.json(await authService.resetPassword(req.body.token, req.body.password));
}

export async function setupTwoFactor(req, res) {
  res.json(await authService.setupTwoFactor(req.user.id));
}

export async function verifyTwoFactor(req, res) {
  res.json(await authService.verifyTwoFactor(req.user.id, req.body.code));
}

export async function disableTwoFactor(req, res) {
  res.json(await authService.disableTwoFactor(req.user.id, req.body.password, req.body.code));
}


export async function googleOAuth(req, res) {
  res.json(await authService.googleOAuth(req.body.idToken));
}

export async function completeTwoFactor(req, res) {
  res.json(await authService.completeTwoFactorChallenge(req.body.challengeToken, req.body.code));
}
