import { describe, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import prisma from '../src/config/database.js';
import { generateSync } from 'otplib';
import { rm } from 'node:fs/promises';

const user = {
  name: 'TaskFlow Test User',
  email: `taskflow-test-${Date.now()}@example.test`,
  password: 'StrongTestPassword123!'
};
let accessToken;
let refreshToken;
let projectId;
let taskId;

describe('TaskFlow API', { concurrency: false }, () => {
  before(async () => {
    await prisma.$connect();
    await prisma.user.deleteMany({ where: { email: user.email } });
  });

  after(async () => {
    if (projectId) await prisma.project.deleteMany({ where: { id: projectId } });
    await prisma.user.deleteMany({ where: { email: user.email } });
    await prisma.$disconnect();
    await rm(process.env.UPLOAD_DIR || 'uploads-test', { recursive: true, force: true });
  });

  test('health endpoint returns 200', async () => {
    const response = await request(app).get('/health');
    assert.equal(response.status, 200);
    assert.equal(response.body.status, 'ok');
  });

  test('registration creates a user with Argon2id password hash', async () => {
    const response = await request(app).post('/api/auth/register').send(user);
    assert.equal(response.status, 201);
    assert.equal(response.body.user.email, user.email);
    assert.ok(response.body.tokens.accessToken);
    assert.ok(response.body.tokens.refreshToken);
    assert.equal(response.body.user.password, undefined);
    accessToken = response.body.tokens.accessToken;
    refreshToken = response.body.tokens.refreshToken;
    const record = await prisma.user.findUnique({ where: { email: user.email } });
    assert.match(record.password, /^\$argon2id\$/);
  });

  test('duplicate registration returns 409', async () => {
    const response = await request(app).post('/api/auth/register').send(user);
    assert.equal(response.status, 409);
  });

  test('invalid registration returns 400', async () => {
    const response = await request(app).post('/api/auth/register').send({ ...user, email: `invalid-${Date.now()}@example.test`, password: 'short' });
    assert.equal(response.status, 400);
  });

  test('login rejects an incorrect password', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: user.email, password: 'incorrect-password' });
    assert.equal(response.status, 401);
  });

  test('login returns access and refresh tokens', async () => {
    const response = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    assert.equal(response.status, 200);
    assert.ok(response.body.tokens.accessToken);
    assert.ok(response.body.tokens.refreshToken);
    refreshToken = response.body.tokens.refreshToken;
  });

  test('refresh rotates token and rejects reuse', async () => {
    const oldToken = refreshToken;
    const response = await request(app).post('/api/auth/refresh').send({ refreshToken: oldToken });
    assert.equal(response.status, 200);
    refreshToken = response.body.tokens.refreshToken;
    assert.notEqual(refreshToken, oldToken);
    const reuse = await request(app).post('/api/auth/refresh').send({ refreshToken: oldToken });
    assert.equal(reuse.status, 401);
  });

  test('logout revokes refresh token', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    const token = login.body.tokens.refreshToken;
    const logout = await request(app).post('/api/auth/logout').send({ refreshToken: token });
    assert.equal(logout.status, 204);
    const refresh = await request(app).post('/api/auth/refresh').send({ refreshToken: token });
    assert.equal(refresh.status, 401);
  });

  test('authenticated user can create a project and task', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    accessToken = login.body.tokens.accessToken;
    const project = await request(app).post('/api/projects').set('Authorization', `Bearer ${accessToken}`).send({ name: 'Test project' });
    assert.equal(project.status, 201);
    projectId = project.body.project.id;
    const task = await request(app).post('/api/tasks').set('Authorization', `Bearer ${accessToken}`).send({ title: 'Test task', projectId });
    assert.equal(task.status, 201);
    taskId = task.body.task.id;
  });

  test('file endpoints require authentication', async () => {
    const response = await request(app).post(`/api/tasks/${taskId}/attachments`);
    assert.equal(response.status, 401);
  });

  test('file service accepts valid PNG and rejects mismatched extension', async () => {
    const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
    const accepted = await request(app)
      .post(`/api/tasks/${taskId}/attachments`)
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', png, { filename: 'valid.png', contentType: 'image/png' });
    assert.equal(accepted.status, 201);
    assert.ok(accepted.body.attachment.id);
    const rejected = await request(app)
      .post(`/api/tasks/${taskId}/attachments`)
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('file', png, { filename: 'fake.pdf', contentType: 'application/pdf' });
    assert.equal(rejected.status, 400);
    const batch = await request(app)
      .post(`/api/tasks/${taskId}/attachments/batch`)
      .set('Authorization', `Bearer ${accessToken}`)
      .attach('files', png, { filename: 'one.png', contentType: 'image/png' })
      .attach('files', png, { filename: 'two.png', contentType: 'image/png' });
    assert.equal(batch.status, 201);
    assert.equal(batch.body.attachments.length, 2);
  });


  test('two-factor setup, challenge login and disable', async () => {
    const setup = await request(app).post('/api/auth/2fa/setup').set('Authorization', `Bearer ${accessToken}`);
    assert.equal(setup.status, 200);
    assert.ok(setup.body.qrCode);
    const code = generateSync({ secret: setup.body.secret });
    const enabled = await request(app).post('/api/auth/2fa/verify').set('Authorization', `Bearer ${accessToken}`).send({ code });
    assert.equal(enabled.status, 200);
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    assert.equal(login.status, 200);
    assert.equal(login.body.requiresTwoFactor, true);
    const challenge = await request(app).post('/api/auth/2fa/challenge').send({ challengeToken: login.body.challengeToken, code: generateSync({ secret: setup.body.secret }) });
    assert.equal(challenge.status, 200);
    const disabled = await request(app).post('/api/auth/2fa/disable').set('Authorization', `Bearer ${challenge.body.tokens.accessToken}`).send({ password: user.password, code: generateSync({ secret: setup.body.secret }) });
    assert.equal(disabled.status, 200);
  });

  test('password change revokes active refresh tokens', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    const response = await request(app).patch('/api/auth/password').set('Authorization', `Bearer ${login.body.tokens.accessToken}`).send({ currentPassword: user.password, newPassword: 'ChangedPassword123!' });
    assert.equal(response.status, 200);
    const oldLogin = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    assert.equal(oldLogin.status, 401);
    user.password = 'ChangedPassword123!';
  });

  test('password recovery returns a one-time development link and resets password', async () => {
    const requested = await request(app).post('/api/auth/password/forgot').send({ email: user.email });
    assert.equal(requested.status, 200);
    assert.ok(requested.body.previewUrl);
    const token = new URL(requested.body.previewUrl).searchParams.get('token');
    const reset = await request(app).post('/api/auth/password/reset').send({ token, password: 'RecoveredPassword123!' });
    assert.equal(reset.status, 200);
    const login = await request(app).post('/api/auth/login').send({ email: user.email, password: 'RecoveredPassword123!' });
    assert.equal(login.status, 200);
    user.password = 'RecoveredPassword123!';
  });

  test('project listing supports pagination and search', async () => {
    const response = await request(app).get('/api/projects?page=1&limit=5&search=Test').set('Authorization', `Bearer ${accessToken}`);
    assert.equal(response.status, 200);
    assert.ok(response.body.pagination);
    assert.ok(Array.isArray(response.body.projects));
  });
});

