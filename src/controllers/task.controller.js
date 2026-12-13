import prisma from '../config/database.js';
import asyncHandler from '../utils/asyncHandler.js';
import httpError from '../utils/httpError.js';
import {  logActivity  } from '../utils/activity.js';

async function ensureProjectMember(projectId, user) {
  const project = await prisma.project.findUnique({ where: { id: projectId }, include: { members: true } });
  if (!project) throw httpError(404, 'Проєкт не знайдено');
  const membership = project.members.find(member => member.userId === user.id);
  if (user.role !== 'ADMIN' && !membership) throw httpError(403, 'Немає доступу до цього проєкту');
  return { project, membership };
}

async function ensureTaskAccess(taskId, user) {
  const task = await prisma.task.findUnique({ where: { id: taskId }, include: { project: { include: { members: true } } } });
  if (!task) throw httpError(404, 'Завдання не знайдено');
  const membership = task.project.members.find(member => member.userId === user.id);
  if (user.role !== 'ADMIN' && !membership) throw httpError(403, 'Немає доступу до цього завдання');
  return { task, membership };
}

async function validateAssignee(projectId, assigneeId) {
  if (assigneeId == null) return;
  const membership = await prisma.projectMember.findUnique({ where: { projectId_userId: { projectId, userId: assigneeId } } });
  if (!membership) throw httpError(400, 'Відповідальний має бути учасником цього проєкту');
}

export const create = asyncHandler(async (req, res) => {
  const { projectId, assigneeId, dueDate, ...fields } = req.body;
  const { project, membership } = await ensureProjectMember(projectId, req.user);
  if (req.user.role !== 'ADMIN' && membership.role !== 'MANAGER') throw httpError(403, 'Створювати завдання може менеджер проєкту');
  await validateAssignee(projectId, assigneeId);
  const task = await prisma.task.create({ data: { ...fields, projectId, createdById: req.user.id, assigneeId: assigneeId ?? null, dueDate: dueDate ? new Date(dueDate) : null } });
  await logActivity({ action: 'TASK_CREATED', userId: req.user.id, projectId, taskId: task.id, details: { title: task.title } });
  res.status(201).json({ task });
});

export const list = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
  const search = String(req.query.search || '').trim();
  const where = {};
  const projectId = req.query.projectId ? Number(req.query.projectId) : undefined;
  if (projectId && Number.isInteger(projectId)) where.projectId = projectId;
  if (['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'].includes(req.query.status)) where.status = req.query.status;
  if (['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(req.query.priority)) where.priority = req.query.priority;
  if (req.query.assigneeId && Number.isInteger(Number(req.query.assigneeId))) where.assigneeId = Number(req.query.assigneeId);
  if (search) where.OR = [{ title: { contains: search, mode: 'insensitive' } }, { description: { contains: search, mode: 'insensitive' } }];
  if (req.user.role !== 'ADMIN') where.project = { members: { some: { userId: req.user.id } } };
  const sortable = ['createdAt', 'updatedAt', 'dueDate', 'title', 'priority', 'status'];
  const sortBy = sortable.includes(req.query.sortBy) ? req.query.sortBy : 'createdAt';
  const order = req.query.order === 'asc' ? 'asc' : 'desc';
  const [tasks, total] = await Promise.all([
    prisma.task.findMany({ where, skip: (page - 1) * limit, take: limit, include: { assignee: { select: { id: true, name: true, email: true } }, createdBy: { select: { id: true, name: true } }, _count: { select: { comments: true, attachments: true } } }, orderBy: { [sortBy]: order } }),
    prisma.task.count({ where })
  ]);
  res.json({ tasks, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
});

export const get = asyncHandler(async (req, res) => {
  const { task } = await ensureTaskAccess(Number(req.params.id), req.user);
  const result = await prisma.task.findUnique({ where: { id: task.id }, include: { assignee: { select: { id: true, name: true, email: true } }, createdBy: { select: { id: true, name: true } }, project: { select: { id: true, name: true } }, _count: { select: { comments: true, attachments: true } } } });
  res.json({ task: result });
});

export const update = asyncHandler(async (req, res) => {
  const { task, membership } = await ensureTaskAccess(Number(req.params.id), req.user);
  const isManager = req.user.role === 'ADMIN' || membership.role === 'MANAGER';
  const allowedKeys = isManager ? ['title', 'description', 'status', 'priority', 'dueDate', 'assigneeId'] : ['status'];
  const data = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowedKeys.includes(key)));
  if (!Object.keys(data).length) throw httpError(403, 'Недостатньо прав або немає полів для оновлення');
  if (data.assigneeId !== undefined) await validateAssignee(task.projectId, data.assigneeId);
  if (data.dueDate !== undefined) data.dueDate = data.dueDate ? new Date(data.dueDate) : null;
  const updated = await prisma.task.update({ where: { id: task.id }, data });
  await logActivity({ action: 'TASK_UPDATED', userId: req.user.id, projectId: task.projectId, taskId: task.id, details: data });
  res.json({ task: updated });
});

export const remove = asyncHandler(async (req, res) => {
  const { task, membership } = await ensureTaskAccess(Number(req.params.id), req.user);
  if (req.user.role !== 'ADMIN' && membership.role !== 'MANAGER' && task.createdById !== req.user.id) throw httpError(403, 'Видалити завдання може менеджер або його автор');
  await prisma.task.delete({ where: { id: task.id } });
  await logActivity({ action: 'TASK_DELETED', userId: req.user.id, projectId: task.projectId, details: { taskId: task.id, title: task.title } });
  res.json({ message: 'Завдання видалено' });
});

export { ensureTaskAccess };
