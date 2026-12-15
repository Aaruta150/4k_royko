import prisma from '../config/database.js';
import asyncHandler from '../utils/asyncHandler.js';
import httpError from '../utils/httpError.js';

export const list = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const where = {
    userId: req.user.id
  };

  const [notifications, readGroups] = await Promise.all([
    prisma.notification.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' }
    }),
    prisma.notification.groupBy({
      by: ['readAt'],
      where,
      _count: { _all: true }
    })
  ]);

  const total = readGroups.reduce(
    (sum, group) => sum + group._count._all,
    0
  );
  const unreadCount = readGroups.find(group => group.readAt === null)?._count._all || 0;

  res.json({
    notifications,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      hasMore: skip + notifications.length < total
    }
  });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  const notification = await prisma.notification.findFirst({
    where: {
      id,
      userId: req.user.id
    }
  });

  if (!notification) {
    throw httpError(404, 'Сповіщення не знайдено');
  }

  const updated = notification.readAt
    ? notification
    : await prisma.notification.update({
        where: { id: notification.id },
        data: { readAt: new Date() }
      });

  res.json({
    message: 'Сповіщення позначено як прочитане',
    notification: updated
  });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await prisma.notification.updateMany({
    where: {
      userId: req.user.id,
      readAt: null
    },
    data: {
      readAt: new Date()
    }
  });

  res.json({
    message: 'Усі сповіщення позначено як прочитані',
    updatedCount: result.count
  });
});
