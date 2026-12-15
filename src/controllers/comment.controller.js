import prisma from '../config/database.js';
import asyncHandler from '../utils/asyncHandler.js';
import httpError from '../utils/httpError.js';
import { logActivity } from '../utils/activity.js';
import { ensureTaskAccess, assertTaskAccess } from './task.controller.js';
import { createNotifications } from '../services/notification.service.js';
import { emitProjectEvent } from '../socket/index.js';

async function getProjectMemberIds(projectId) {
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    select: { userId: true }
  });

  return members.map(member => member.userId);
}

export const create = asyncHandler(async (req, res) => {
  const taskId = Number(req.params.id);
  const { task } = await ensureTaskAccess(taskId, req.user);

  const comment = await prisma.comment.create({
    data: {
      content: req.body.content,
      taskId,
      authorId: req.user.id
    },
    include: {
      author: {
        select: {
          id: true,
          name: true
        }
      }
    }
  });

  await logActivity({
    action: 'COMMENT_CREATED',
    userId: req.user.id,
    projectId: task.projectId,
    taskId,
    details: { commentId: comment.id }
  });

  const userIds = await getProjectMemberIds(task.projectId);

  await createNotifications({
    userIds,
    actorId: req.user.id,
    projectId: task.projectId,
    type: 'COMMENT_ADDED',
    priority: 'NORMAL',
    title: 'Новий коментар',
    message: `${comment.author.name} залишив коментар до завдання «${task.title}»`,
    data: {
      projectId: task.projectId,
      taskId,
      commentId: comment.id
    }
  });

  emitProjectEvent(task.projectId, 'comment:created', {
    comment,
    taskId,
    createdBy: req.user.id
  });

  res.status(201).json({ comment });
});

export const list = asyncHandler(async (req, res) => {
  const taskId = Number(req.params.id);

  await ensureTaskAccess(taskId, req.user);

  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const where = { taskId };

  const [comments, total] = await Promise.all([
    prisma.comment.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        author: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    }),
    prisma.comment.count({ where })
  ]);

  res.json({
    comments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  });
});

export const update = asyncHandler(async (req, res) => {
  const comment = await prisma.comment.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      task: {
        include: {
          project: {
            include: {
              members: {
                where: { userId: req.user.id },
                select: { userId: true, role: true, projectId: true }
              }
            }
          }
        }
      }
    }
  });

  if (!comment) throw httpError(404, 'Коментар не знайдено');

  assertTaskAccess(comment.task, req.user);

  if (comment.authorId !== req.user.id && req.user.role !== 'ADMIN') {
    throw httpError(403, 'Можна редагувати лише власні коментарі');
  }

  const updated = await prisma.comment.update({
    where: { id: comment.id },
    data: { content: req.body.content }
  });

  await logActivity({
    action: 'COMMENT_UPDATED',
    userId: req.user.id,
    projectId: comment.task.projectId,
    taskId: comment.taskId,
    details: { commentId: comment.id }
  });

  emitProjectEvent(comment.task.projectId, 'comment:updated', {
    comment: updated,
    taskId: comment.taskId,
    updatedBy: req.user.id
  });

  res.json({ comment: updated });
});

export const remove = asyncHandler(async (req, res) => {
  const comment = await prisma.comment.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      task: {
        include: {
          project: {
            include: {
              members: {
                where: { userId: req.user.id },
                select: { userId: true, role: true, projectId: true }
              }
            }
          }
        }
      }
    }
  });

  if (!comment) throw httpError(404, 'Коментар не знайдено');

  assertTaskAccess(comment.task, req.user);

  if (comment.authorId !== req.user.id && req.user.role !== 'ADMIN') {
    throw httpError(403, 'Можна видаляти лише власні коментарі');
  }

  await prisma.comment.delete({
    where: { id: comment.id }
  });

  await logActivity({
    action: 'COMMENT_DELETED',
    userId: req.user.id,
    projectId: comment.task.projectId,
    taskId: comment.taskId,
    details: { commentId: comment.id }
  });

  emitProjectEvent(comment.task.projectId, 'comment:deleted', {
    commentId: comment.id,
    taskId: comment.taskId,
    deletedBy: req.user.id
  });

  res.json({ message: 'Коментар видалено' });
});
