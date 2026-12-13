import prisma from '../config/database.js';
import asyncHandler from '../utils/asyncHandler.js';
import httpError from '../utils/httpError.js';
import {  logActivity  } from '../utils/activity.js';
import {  ensureTaskAccess  } from './task.controller.js';

export const create = asyncHandler(async (req, res) => {
  const taskId = Number(req.params.id);
  const { task } = await ensureTaskAccess(taskId, req.user);
  const comment = await prisma.comment.create({ data: { content: req.body.content, taskId, authorId: req.user.id }, include: { author: { select: { id: true, name: true } } } });
  await logActivity({ action: 'COMMENT_CREATED', userId: req.user.id, projectId: task.projectId, taskId, details: { commentId: comment.id } });
  res.status(201).json({ comment });
});

export const list = asyncHandler(async (req, res) => {
  const taskId = Number(req.params.id);
  await ensureTaskAccess(taskId, req.user);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const where = { taskId };
  const [comments, total] = await Promise.all([
    prisma.comment.findMany({ where, skip: (page - 1) * limit, take: limit, include: { author: { select: { id: true, name: true } } }, orderBy: { createdAt: 'asc' } }),
    prisma.comment.count({ where })
  ]);
  res.json({ comments, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

export const update = asyncHandler(async (req, res) => {
  const comment = await prisma.comment.findUnique({ where: { id: Number(req.params.id) }, include: { task: true } });
  if (!comment) throw httpError(404, 'Коментар не знайдено');
  await ensureTaskAccess(comment.taskId, req.user);
  if (comment.authorId !== req.user.id && req.user.role !== 'ADMIN') throw httpError(403, 'Можна редагувати лише власні коментарі');
  const updated = await prisma.comment.update({ where: { id: comment.id }, data: { content: req.body.content } });
  await logActivity({ action: 'COMMENT_UPDATED', userId: req.user.id, projectId: comment.task.projectId, taskId: comment.taskId, details: { commentId: comment.id } });
  res.json({ comment: updated });
});

export const remove = asyncHandler(async (req, res) => {
  const comment = await prisma.comment.findUnique({ where: { id: Number(req.params.id) }, include: { task: true } });
  if (!comment) throw httpError(404, 'Коментар не знайдено');
  await ensureTaskAccess(comment.taskId, req.user);
  if (comment.authorId !== req.user.id && req.user.role !== 'ADMIN') throw httpError(403, 'Можна видаляти лише власні коментарі');
  await prisma.comment.delete({ where: { id: comment.id } });
  await logActivity({ action: 'COMMENT_DELETED', userId: req.user.id, projectId: comment.task.projectId, taskId: comment.taskId, details: { commentId: comment.id } });
  res.json({ message: 'Коментар видалено' });
});
