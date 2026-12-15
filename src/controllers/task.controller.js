import prisma from '../config/database.js';
import asyncHandler from '../utils/asyncHandler.js';
import httpError from '../utils/httpError.js';
import { logActivity } from '../utils/activity.js';
import { createNotifications } from '../services/notification.service.js';
import { emitProjectEvent } from '../socket/index.js';

async function ensureProjectMember(projectId, user) {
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

export function assertTaskAccess(task, user) {
  const membership = task.project.members[0] || null;

  if (user.role !== 'ADMIN' && !membership) {
    throw httpError(403, 'Немає доступу до цього завдання');
  }

  return { task, membership };
}

async function ensureTaskAccess(taskId, user) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: {
        include: {
          members: {
            where: { userId: user.id },
            select: { userId: true, role: true, projectId: true }
          }
        }
      }
    }
  });

  if (!task) throw httpError(404, 'Завдання не знайдено');

  return assertTaskAccess(task, user);
}

async function validateAssignee(projectId, assigneeId) {
  if (assigneeId == null) return;

  const membership = await prisma.projectMember.findUnique({
    where: {
      projectId_userId: {
        projectId,
        userId: assigneeId
      }
    }
  });

  if (!membership) {
    throw httpError(400, 'Відповідальний має бути учасником цього проєкту');
  }
}

async function getProjectMemberIds(projectId) {
  const members = await prisma.projectMember.findMany({
    where: { projectId },
    select: { userId: true }
  });

  return members.map(member => member.userId);
}

function getNotificationPriority(priority) {
  const priorities = {
    LOW: 'LOW',
    MEDIUM: 'NORMAL',
    HIGH: 'HIGH',
    URGENT: 'URGENT'
  };

  return priorities[priority] || 'NORMAL';
}

export const create = asyncHandler(async (req, res) => {
  const { projectId, assigneeId, dueDate, ...fields } = req.body;

  const { project, membership } = await ensureProjectMember(
    projectId,
    req.user
  );

  if (req.user.role !== 'ADMIN' && membership.role !== 'MANAGER') {
    throw httpError(403, 'Створювати завдання може менеджер проєкту');
  }

  await validateAssignee(projectId, assigneeId);

  const task = await prisma.task.create({
    data: {
      ...fields,
      projectId,
      createdById: req.user.id,
      assigneeId: assigneeId ?? null,
      dueDate: dueDate ? new Date(dueDate) : null
    }
  });

  await logActivity({
    action: 'TASK_CREATED',
    userId: req.user.id,
    projectId,
    taskId: task.id,
    details: { title: task.title }
  });

  const userIds = await getProjectMemberIds(projectId);

  await createNotifications({
    userIds,
    actorId: req.user.id,
    projectId,
    type: 'TASK_CREATED',
    priority: getNotificationPriority(task.priority),
    title: 'Створено нове завдання',
    message: `У проєкті «${project.name}» створено завдання «${task.title}»`,
    data: {
      projectId,
      taskId: task.id
    }
  });

  if (task.assigneeId) {
    await createNotifications({
      userIds: [task.assigneeId],
      actorId: req.user.id,
      projectId,
      type: 'TASK_ASSIGNED',
      priority: getNotificationPriority(task.priority),
      title: 'Вам призначено завдання',
      message: `Ви відповідальні за завдання «${task.title}»`,
      data: {
        projectId,
        taskId: task.id
      }
    });
  }

  emitProjectEvent(projectId, 'task:created', {
    task,
    createdBy: req.user.id
  });

  res.status(201).json({ task });
});

export const list = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);
  const search = String(req.query.search || '').trim();

  const where = {};

  const projectId = req.query.projectId
    ? Number(req.query.projectId)
    : undefined;

  if (projectId && Number.isInteger(projectId)) {
    where.projectId = projectId;
  }

  if (['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'].includes(req.query.status)) {
    where.status = req.query.status;
  }

  if (['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(req.query.priority)) {
    where.priority = req.query.priority;
  }

  if (req.query.assigneeId && Number.isInteger(Number(req.query.assigneeId))) {
    where.assigneeId = Number(req.query.assigneeId);
  }

  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } }
    ];
  }

  if (req.user.role !== 'ADMIN') {
    where.project = {
      members: {
        some: { userId: req.user.id }
      }
    };
  }

  const sortable = [
    'createdAt',
    'updatedAt',
    'dueDate',
    'title',
    'priority',
    'status'
  ];

  const sortBy = sortable.includes(req.query.sortBy)
    ? req.query.sortBy
    : 'createdAt';

  const order = req.query.order === 'asc' ? 'asc' : 'desc';

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        assignee: {
          select: {
            id: true,
            name: true,
            email: true
          }
        },
        createdBy: {
          select: {
            id: true,
            name: true
          }
        },
        _count: {
          select: {
            comments: true,
            attachments: true
          }
        }
      },
      orderBy: { [sortBy]: order }
    }),
    prisma.task.count({ where })
  ]);

  res.json({
    tasks,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  });
});

export const get = asyncHandler(async (req, res) => {
  const task = await prisma.task.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      assignee: {
        select: {
          id: true,
          name: true,
          email: true
        }
      },
      createdBy: {
        select: {
          id: true,
          name: true
        }
      },
      project: {
        include: {
          members: {
            where: { userId: req.user.id },
            select: { userId: true, role: true, projectId: true }
          }
        }
      },
      _count: {
        select: {
          comments: true,
          attachments: true
        }
      }
    }
  });

  if (!task) throw httpError(404, 'Завдання не знайдено');

  assertTaskAccess(task, req.user);

  task.project = {
    id: task.project.id,
    name: task.project.name
  };

  res.json({ task });
});

export const update = asyncHandler(async (req, res) => {
  const { task, membership } = await ensureTaskAccess(
    Number(req.params.id),
    req.user
  );

  const isManager = req.user.role === 'ADMIN' || membership.role === 'MANAGER';

  const allowedKeys = isManager
    ? ['title', 'description', 'status', 'priority', 'dueDate', 'assigneeId']
    : ['status'];

  const data = Object.fromEntries(
    Object.entries(req.body).filter(([key]) => allowedKeys.includes(key))
  );

  if (!Object.keys(data).length) {
    throw httpError(403, 'Недостатньо прав або немає полів для оновлення');
  }

  if (data.assigneeId !== undefined) {
    await validateAssignee(task.projectId, data.assigneeId);
  }

  if (data.dueDate !== undefined) {
    data.dueDate = data.dueDate ? new Date(data.dueDate) : null;
  }

  const updated = await prisma.task.update({
    where: { id: task.id },
    data
  });

  await logActivity({
    action: 'TASK_UPDATED',
    userId: req.user.id,
    projectId: task.projectId,
    taskId: task.id,
    details: data
  });

  const userIds = await getProjectMemberIds(task.projectId);

  await createNotifications({
    userIds,
    actorId: req.user.id,
    projectId: task.projectId,
    type: 'TASK_UPDATED',
    priority: getNotificationPriority(updated.priority),
    title: 'Завдання оновлено',
    message: `Завдання «${updated.title}» було оновлено`,
    data: {
      projectId: task.projectId,
      taskId: task.id
    }
  });

  if (
    data.assigneeId !== undefined &&
    data.assigneeId !== task.assigneeId &&
    updated.assigneeId
  ) {
    await createNotifications({
      userIds: [updated.assigneeId],
      actorId: req.user.id,
      projectId: task.projectId,
      type: 'TASK_ASSIGNED',
      priority: getNotificationPriority(updated.priority),
      title: 'Вам призначено завдання',
      message: `Ви відповідальні за завдання «${updated.title}»`,
      data: {
        projectId: task.projectId,
        taskId: task.id
      }
    });
  }

  emitProjectEvent(task.projectId, 'task:updated', {
    task: updated,
    updatedBy: req.user.id
  });

  res.json({ task: updated });
});

export const remove = asyncHandler(async (req, res) => {
  const { task, membership } = await ensureTaskAccess(
    Number(req.params.id),
    req.user
  );

  if (
    req.user.role !== 'ADMIN' &&
    membership.role !== 'MANAGER' &&
    task.createdById !== req.user.id
  ) {
    throw httpError(403, 'Видалити завдання може менеджер або його автор');
  }

  await prisma.task.delete({
    where: { id: task.id }
  });

  await logActivity({
    action: 'TASK_DELETED',
    userId: req.user.id,
    projectId: task.projectId,
    details: {
      taskId: task.id,
      title: task.title
    }
  });

  emitProjectEvent(task.projectId, 'task:deleted', {
    taskId: task.id,
    deletedBy: req.user.id
  });

  res.json({ message: 'Завдання видалено' });
});

export { ensureTaskAccess };
