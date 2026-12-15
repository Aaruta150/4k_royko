import prisma from '../config/database.js';
import asyncHandler from '../utils/asyncHandler.js';
import httpError from '../utils/httpError.js';
import { logActivity } from '../utils/activity.js';
import { createNotifications } from '../services/notification.service.js';
import { emitProjectEvent } from '../socket/index.js';

async function ensureProjectAccess(projectId, user) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      members: {
        where: { userId: user.id },
        select: { userId: true, role: true, projectId: true }
      }
    }
  });

  if (!project) throw httpError(404, 'Проєкт не знайдено');

  const membership = project.members[0] || null;

  if (user.role !== 'ADMIN' && !membership) {
    throw httpError(403, 'Немає доступу до цього проєкту');
  }

  return { project, membership };
}

async function getProjectMemberIds(projectId) {
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    select: { userId: true }
  });

  return members.map(member => member.userId);
}

export const create = asyncHandler(async (req, res) => {
  const project = await prisma.project.create({
    data: {
      ...req.body,
      createdById: req.user.id,
      members: {
        create: {
          userId: req.user.id,
          role: 'MANAGER'
        }
      }
    }
  });

  await logActivity({
    action: 'PROJECT_CREATED',
    userId: req.user.id,
    projectId: project.id,
    details: { name: project.name }
  });

  res.status(201).json({ project });
});

export const list = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
  const search = String(req.query.search || '').trim();
  const status = req.query.status;

  const where = req.user.role === 'ADMIN'
    ? {}
    : { members: { some: { userId: req.user.id } } };

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } }
    ];
  }

  if (['ACTIVE', 'COMPLETED', 'ARCHIVED'].includes(status)) {
    where.status = status;
  }

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: {
          select: {
            members: true,
            tasks: true
          }
        }
      },
      orderBy: { updatedAt: 'desc' }
    }),
    prisma.project.count({ where })
  ]);

  res.json({
    projects,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  });
});

export const get = asyncHandler(async (req, res) => {
  const project = await prisma.project.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true
            }
          }
        }
      },
      _count: {
        select: { tasks: true }
      }
    }
  });

  if (!project) throw httpError(404, 'Проєкт не знайдено');

  if (
    req.user.role !== 'ADMIN' &&
    !project.members.some(member => member.userId === req.user.id)
  ) {
    throw httpError(403, 'Немає доступу до цього проєкту');
  }

  res.json({ project });
});

export const update = asyncHandler(async (req, res) => {
  const { project, membership } = await ensureProjectAccess(
    Number(req.params.id),
    req.user
  );

  if (req.user.role !== 'ADMIN' && membership.role !== 'MANAGER') {
    throw httpError(403, 'Редагувати проєкт може лише менеджер');
  }

  const updated = await prisma.project.update({
    where: { id: project.id },
    data: req.body
  });

  await logActivity({
    action: 'PROJECT_UPDATED',
    userId: req.user.id,
    projectId: project.id,
    details: req.body
  });

  const userIds = await getProjectMemberIds(project.id);

  await createNotifications({
    userIds,
    actorId: req.user.id,
    projectId: project.id,
    type: 'PROJECT_UPDATED',
    priority: 'NORMAL',
    title: 'Проєкт оновлено',
    message: `Проєкт «${updated.name}» було оновлено`,
    data: { projectId: project.id }
  });

  emitProjectEvent(project.id, 'project:updated', {
    project: updated,
    updatedBy: req.user.id
  });

  res.json({ project: updated });
});

export const remove = asyncHandler(async (req, res) => {
  const { project, membership } = await ensureProjectAccess(
    Number(req.params.id),
    req.user
  );

  if (
    req.user.role !== 'ADMIN' &&
    (membership.role !== 'MANAGER' || project.createdById !== req.user.id)
  ) {
    throw httpError(403, 'Видалити проєкт може його автор або адміністратор');
  }

  emitProjectEvent(project.id, 'project:deleted', {
    projectId: project.id,
    deletedBy: req.user.id
  });

  await prisma.project.delete({
    where: { id: project.id }
  });

  res.json({ message: 'Проєкт видалено' });
});

export const addMember = asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const { project, membership } = await ensureProjectAccess(projectId, req.user);

  if (req.user.role !== 'ADMIN' && membership.role !== 'MANAGER') {
    throw httpError(403, 'Додавати учасників може лише менеджер');
  }

  const user = await prisma.user.findUnique({
    where: { id: req.body.userId }
  });

  if (!user) throw httpError(404, 'Користувача не знайдено');

  const member = await prisma.projectMember.create({
    data: {
      projectId,
      userId: req.body.userId,
      role: req.body.role || 'MEMBER'
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true
        }
      }
    }
  });

  await logActivity({
    action: 'MEMBER_ADDED',
    userId: req.user.id,
    projectId,
    details: { addedUserId: user.id }
  });

  const userIds = await getProjectMemberIds(projectId);

  await createNotifications({
    userIds,
    actorId: req.user.id,
    projectId,
    type: 'MEMBER_ADDED',
    priority: 'NORMAL',
    title: 'Новий учасник проєкту',
    message: `${user.name} приєднався до проєкту «${project.name}»`,
    data: {
      projectId,
      userId: user.id
    }
  });

  emitProjectEvent(projectId, 'project:member-added', {
    member,
    addedBy: req.user.id
  });

  res.status(201).json({ member });
});

export const listMembers = asyncHandler(async (req, res) => {
  const { project } = await ensureProjectAccess(
    Number(req.params.id),
    req.user
  );

  const members = await prisma.projectMember.findMany({
    where: { projectId: project.id },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true
        }
      }
    }
  });

  res.json({ members });
});

export const removeMember = asyncHandler(async (req, res) => {
  const projectId = Number(req.params.id);
  const userId = Number(req.params.userId);

  const { project, membership } = await ensureProjectAccess(projectId, req.user);

  if (req.user.role !== 'ADMIN' && membership.role !== 'MANAGER') {
    throw httpError(403, 'Видаляти учасників може лише менеджер');
  }

  if (project.createdById === userId) {
    throw httpError(400, 'Не можна видалити автора проєкту з його власного проєкту');
  }

  const removedUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true }
  });

  await prisma.projectMember.delete({
    where: {
      projectId_userId: {
        projectId,
        userId
      }
    }
  });

  await logActivity({
    action: 'MEMBER_REMOVED',
    userId: req.user.id,
    projectId,
    details: { removedUserId: userId }
  });

  const remainingUserIds = await getProjectMemberIds(projectId);

  await createNotifications({
    userIds: [...remainingUserIds, userId],
    actorId: req.user.id,
    projectId,
    type: 'MEMBER_REMOVED',
    priority: 'NORMAL',
    title: 'Зміна складу проєкту',
    message: `${removedUser?.name || 'Учасника'} видалено з проєкту «${project.name}»`,
    data: {
      projectId,
      userId
    }
  });

  emitProjectEvent(projectId, 'project:member-removed', {
    projectId,
    userId,
    removedBy: req.user.id
  });

  res.json({ message: 'Учасника видалено' });
});

export const activity = asyncHandler(async (req, res) => {
  const { project } = await ensureProjectAccess(
    Number(req.params.id),
    req.user
  );

  const activity = await prisma.activityLog.findMany({
    where: { projectId: project.id },
    include: {
      user: {
        select: {
          id: true,
          name: true
        }
      }
    },
    orderBy: { createdAt: 'desc' },
    take: 100
  });

  res.json({ activity });
});

export const statistics = asyncHandler(async (req, res) => {
  const { project } = await ensureProjectAccess(
    Number(req.params.id),
    req.user
  );

  const [total, grouped, members] = await Promise.all([
    prisma.task.count({
      where: { projectId: project.id }
    }),
    prisma.task.groupBy({
      by: ['status'],
      where: { projectId: project.id },
      _count: { _all: true }
    }),
    prisma.projectMember.count({
      where: { projectId: project.id }
    })
  ]);

  const byStatus = Object.fromEntries(
    ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'].map(status => [status, 0])
  );

  grouped.forEach(item => {
    byStatus[item.status] = item._count._all;
  });

  res.json({
    statistics: {
      totalTasks: total,
      completedTasks: byStatus.DONE,
      completionPercentage: total
        ? Math.round(byStatus.DONE / total * 100)
        : 0,
      members,
      tasksByStatus: byStatus
    }
  });
});
