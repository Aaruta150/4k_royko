import prisma from '../config/database.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import asyncHandler from '../utils/asyncHandler.js';
import httpError from '../utils/httpError.js';
import { ensureTaskAccess, assertTaskAccess } from './task.controller.js';
import { logActivity } from '../utils/activity.js';
import { createNotifications } from '../services/notification.service.js';
import { emitProjectEvent } from '../socket/index.js';

function validSignature(buffer, mimeType) {
  if (mimeType === 'image/jpeg') {
    return buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  }

  if (mimeType === 'image/png') {
    return buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    );
  }

  if (mimeType === 'image/gif') {
    return ['GIF87a', 'GIF89a'].includes(
      buffer.subarray(0, 6).toString()
    );
  }

  if (mimeType === 'image/webp') {
    return buffer.subarray(0, 4).toString() === 'RIFF' &&
      buffer.subarray(8, 12).toString() === 'WEBP';
  }

  if (mimeType === 'application/pdf') {
    return buffer.subarray(0, 5).toString() === '%PDF-';
  }

  return false;
}

async function validateStoredFile(file) {
  const handle = await fs.open(file.path, 'r');
  const buffer = Buffer.alloc(16);

  try {
    await handle.read(buffer, 0, 16, 0);
  } finally {
    await handle.close();
  }

  if (!validSignature(buffer, file.mimetype)) {
    await fs.unlink(file.path).catch(() => {});
    throw httpError(400, 'Вміст файлу не відповідає заявленому типу');
  }
}

async function getProjectMemberIds(projectId) {
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    select: { userId: true }
  });

  return members.map(member => member.userId);
}

function getPublicAttachment(attachment) {
  return {
    id: attachment.id,
    originalName: attachment.originalName,
    mimeType: attachment.mimeType,
    size: attachment.size,
    taskId: attachment.taskId,
    uploadedById: attachment.uploadedById,
    createdAt: attachment.createdAt
  };
}

export const create = asyncHandler(async (req, res) => {
  const singleFile = Boolean(req.file);
  const files = req.files || (req.file ? [req.file] : []);

  if (!files.length) throw httpError(400, 'Файли не передано');

  const taskId = Number(req.params.id);

  try {
    const { task } = await ensureTaskAccess(taskId, req.user);

    for (const file of files) {
      await validateStoredFile(file);
    }

    const created = await prisma.$transaction(
      files.map(file => prisma.attachment.create({
        data: {
          filename: file.filename,
          originalName: file.originalname,
          mimeType: file.mimetype,
          size: file.size,
          path: file.path,
          taskId,
          uploadedById: req.user.id
        }
      }))
    );

    await logActivity({
      action: 'ATTACHMENTS_UPLOADED',
      userId: req.user.id,
      projectId: task.projectId,
      taskId,
      details: {
        attachmentIds: created.map(item => item.id)
      }
    });

    const userIds = await getProjectMemberIds(task.projectId);

    await createNotifications({
      userIds,
      actorId: req.user.id,
      projectId: task.projectId,
      type: 'ATTACHMENT_UPLOADED',
      priority: 'NORMAL',
      title: 'Завантажено нові файли',
      message: `До завдання «${task.title}» додано файли: ${created.map(item => item.originalName).join(', ')}`,
      data: {
        projectId: task.projectId,
        taskId,
        attachmentIds: created.map(item => item.id)
      }
    });

    emitProjectEvent(task.projectId, 'attachment:uploaded', {
      taskId,
      attachments: created.map(getPublicAttachment),
      uploadedBy: req.user.id
    });

    res.status(201).json(
      singleFile
        ? { attachment: created[0] }
        : { attachments: created }
    );
  } catch (error) {
    await Promise.all(
      files.map(file => fs.unlink(file.path).catch(() => {}))
    );

    throw error;
  }
});

export const list = asyncHandler(async (req, res) => {
  const taskId = Number(req.params.id);

  await ensureTaskAccess(taskId, req.user);

  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const where = { taskId };

  const [attachments, total] = await Promise.all([
    prisma.attachment.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        size: true,
        createdAt: true,
        uploadedBy: {
          select: {
            id: true,
            name: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.attachment.count({ where })
  ]);

  res.json({
    attachments,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  });
});

export const download = asyncHandler(async (req, res) => {
  const attachment = await prisma.attachment.findUnique({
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

  if (!attachment) throw httpError(404, 'Файл не знайдено');

  assertTaskAccess(attachment.task, req.user);

  res.download(
    path.resolve(attachment.path),
    attachment.originalName
  );
});

export const update = asyncHandler(async (req, res) => {
  if (!req.file) throw httpError(400, 'Новий файл не передано');

  let fileSaved = false;

  try {
    const attachment = await prisma.attachment.findUnique({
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

    if (!attachment) {
      throw httpError(404, 'Вкладення не знайдено');
    }

    assertTaskAccess(attachment.task, req.user);

    if (
      attachment.uploadedById !== req.user.id &&
      req.user.role !== 'ADMIN'
    ) {
      throw httpError(403, 'Можна оновлювати лише власні вкладення');
    }

    await validateStoredFile(req.file);

    const updated = await prisma.attachment.update({
      where: { id: attachment.id },
      data: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        path: req.file.path
      }
    });

    fileSaved = true;

    await fs.unlink(attachment.path).catch(() => {});

    await logActivity({
      action: 'ATTACHMENT_UPDATED',
      userId: req.user.id,
      projectId: attachment.task.projectId,
      taskId: attachment.taskId,
      details: { attachmentId: attachment.id }
    });

    emitProjectEvent(attachment.task.projectId, 'attachment:updated', {
      attachment: getPublicAttachment(updated),
      taskId: attachment.taskId,
      updatedBy: req.user.id
    });

    res.json({ attachment: updated });
  } catch (error) {
    if (!fileSaved) {
      await fs.unlink(req.file.path).catch(() => {});
    }

    throw error;
  }
});

export const remove = asyncHandler(async (req, res) => {
  const attachment = await prisma.attachment.findUnique({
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

  if (!attachment) throw httpError(404, 'Файл не знайдено');

  assertTaskAccess(attachment.task, req.user);

  if (
    attachment.uploadedById !== req.user.id &&
    req.user.role !== 'ADMIN'
  ) {
    throw httpError(403, 'Можна видаляти лише власні вкладення');
  }

  await prisma.attachment.delete({
    where: { id: attachment.id }
  });

  await fs.unlink(path.resolve(attachment.path)).catch(() => {});

  await logActivity({
    action: 'ATTACHMENT_DELETED',
    userId: req.user.id,
    projectId: attachment.task.projectId,
    taskId: attachment.taskId,
    details: { attachmentId: attachment.id }
  });

  emitProjectEvent(attachment.task.projectId, 'attachment:deleted', {
    attachmentId: attachment.id,
    taskId: attachment.taskId,
    deletedBy: req.user.id
  });

  res.json({ message: 'Вкладення видалено' });
});
