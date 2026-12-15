import prisma from '../config/database.js';

const MAX_RECOVERY_EVENTS = 500;

function parseCursor(value) {
  const cursor = String(value ?? '0');

  if (!/^(0|[1-9]\d*)$/.test(cursor)) {
    throw new Error('Некоректний курсор подій');
  }

  return BigInt(cursor);
}

export async function saveRealtimeEvent({ room, event, payload }) {
  if (!/^(project|user):[1-9]\d*$/.test(room)) {
    throw new Error('Некоректна кімната для realtime-події');
  }

  if (typeof event !== 'string' || !event.trim()) {
    throw new Error('Некоректна назва realtime-події');
  }

  return prisma.realtimeEvent.create({
    data: {
      room,
      event,
      payload
    },
    select: {
      id: true
    }
  });
}

export async function getMissedEvents({ userId, projectIds, lastEventId }) {
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error('Некоректний ID користувача');
  }

  const cursor = parseCursor(lastEventId);

  const allowedRooms = [
    `user:${userId}`,
    ...projectIds
      .filter(id => Number.isSafeInteger(id) && id > 0)
      .map(id => `project:${id}`)
  ];

  const events = await prisma.realtimeEvent.findMany({
    where: {
      room: { in: allowedRooms },
      id: { gt: cursor }
    },
    orderBy: { id: 'asc' },
    take: MAX_RECOVERY_EVENTS + 1
  });

  const hasMore = events.length > MAX_RECOVERY_EVENTS;

  return {
    events: events.slice(0, MAX_RECOVERY_EVENTS).map(item => ({
      id: item.id.toString(),
      room: item.room,
      event: item.event,
      payload: item.payload,
      createdAt: item.createdAt
    })),
    hasMore
  };
}
