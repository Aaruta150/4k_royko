import prisma from '../config/database.js';
import asyncHandler from '../utils/asyncHandler.js';
import httpError from '../utils/httpError.js';

export const list = asyncHandler(async (req, res) => {
  const page = Math.max(Number(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 100);

  const search = String(req.query.search || '').trim();
  const role = String(req.query.role || '').toUpperCase();

  const sortBy = String(req.query.sortBy || 'name');
  const sortOrder = String(req.query.sortOrder || 'asc').toLowerCase();

  const allowedSortFields = ['name', 'email', 'role', 'createdAt'];

 if (role && !['USER', 'MODERATOR', 'ADMIN'].includes(role)) {
    throw httpError(400, 'Недопустиме значення ролі');
  }

  if (!allowedSortFields.includes(sortBy)) {
    throw httpError(400, 'Недопустиме поле для сортування');
  }

  if (!['asc', 'desc'].includes(sortOrder)) {
    throw httpError(400, 'Недопустимий напрямок сортування');
  }

  const where = {
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } }
      ]
    }),
    ...(role && { role })
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true
      },
      orderBy: {
        [sortBy]: sortOrder
      }
    }),
    prisma.user.count({ where })
  ]);

  res.json({
    users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit)
    }
  });
});

export const get = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: Number(req.params.id) },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true
    }
  });

  if (!user) throw httpError(404, 'Користувача не знайдено');

  res.json({ user });
});

export const update = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  if (req.user.id !== id && req.user.role !== 'ADMIN') {
    throw httpError(403, 'Можна редагувати лише власний профіль');
  }

  const user = await prisma.user.update({
    where: { id },
    data: req.body,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      updatedAt: true
    }
  });

  res.json({ user });
});

export const remove = asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  if (req.user.id !== id && req.user.role !== 'ADMIN') {
    throw httpError(403, 'Недостатньо прав');
  }

  if (req.user.id === id && req.user.role === 'ADMIN') {
    throw httpError(400, 'Адміністратор не може видалити власний обліковий запис');
  }

  await prisma.user.delete({ where: { id } });

  res.json({ message: 'Користувача видалено' });
});

export const changeRole = asyncHandler(async (req, res) => {
  const user = await prisma.user.update({
    where: { id: Number(req.params.id) },
    data: { role: req.body.role },
    select: {
      id: true,
      name: true,
      email: true,
      role: true
    }
  });

  res.json({ user });
});

export const setPermissions = asyncHandler(async (req, res) => {
  const userId = Number(req.params.id);
  const permissions = [...new Set(req.body.permissions)];

  const found = await prisma.permission.findMany({
    where: { key: { in: permissions } }
  });

  if (found.length !== permissions.length) {
    throw httpError(400, 'Один або декілька дозволів не існують');
  }

  await prisma.$transaction([
    prisma.rolePermission.deleteMany({ where: { userId } }),
    ...found.map(permission =>
      prisma.rolePermission.create({
        data: { userId, permissionId: permission.id }
      })
    )
  ]);

  res.json({ message: 'Дозволи оновлено', permissions });
});

export const getPermissions = asyncHandler(async (req, res) => {
  const userId = Number(req.params.id);

  const permissions = await prisma.rolePermission.findMany({
    where: { userId },
    include: { permission: true }
  });

  res.json({
    permissions: permissions.map(item => item.permission)
  });
});