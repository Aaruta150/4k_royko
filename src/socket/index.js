import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { authenticateSocket } from '../middleware/socket-auth.middleware.js';
import prisma from '../config/database.js';
import redis from '../config/redis.js';
import {
  registerSocket,
  refreshSocket,
  unregisterSocket,
  getPresenceHeartbeatInterval
} from '../services/presence.service.js';
import {
  saveRealtimeEvent,
  getMissedEvents
} from '../services/realtime-event.service.js';
import {
  consumeSocketRateLimit
} from '../services/socket-rate-limit.service.js';

let io;
let pubClient;
let subClient;

function ensureRedisClients() {
  if (!pubClient || !subClient) {
    pubClient = redis.duplicate();
    subClient = redis.duplicate();
  }
}

function sendAcknowledgement(acknowledge, result) {
  if (typeof acknowledge === 'function') {
    acknowledge(result);
  }
}

async function checkRateLimit(socket, event, acknowledge) {
  try {
    const result = await consumeSocketRateLimit(
      socket.user.id,
      event
    );

    if (result.allowed) return true;

    const response = {
      success: false,
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Перевищено ліміт запитів. Спробуйте пізніше.',
      retryAfter: result.retryAfter
    };

    sendAcknowledgement(acknowledge, response);
    socket.emit('rate_limit:exceeded', {
      event,
      retryAfter: result.retryAfter
    });

    return false;
  } catch (error) {
    process.stderr.write(
      `Socket rate limit error: ${error.message}\n`
    );

    sendAcknowledgement(acknowledge, {
      success: false,
      code: 'RATE_LIMIT_SERVICE_UNAVAILABLE',
      message: 'Не вдалося перевірити ліміт запитів. Спробуйте пізніше.'
    });

    return false;
  }
}

function getProjectRoom(projectId) {
  return `project:${projectId}`;
}

async function persistAndEmit(room, event, payload) {
  if (!io) return false;

  try {
    const savedEvent = await saveRealtimeEvent({
      room,
      event,
      payload
    });

    io.to(room).emit(event, {
      ...payload,
      eventId: savedEvent.id.toString()
    });

    return true;
  } catch (error) {
    process.stderr.write(
      `Realtime event error: ${error.message}\n`
    );

    io.to(room).emit(event, payload);
    return false;
  }
}

export async function connectSocketRedis() {
  ensureRedisClients();

  const results = await Promise.all([
    pubClient.ping(),
    subClient.ping()
  ]);

  if (results.some(result => result !== 'PONG')) {
    throw new Error('Не вдалося підключити Redis-клієнти Socket.IO');
  }
}

export async function closeSocketRedis() {
  const clients = [pubClient, subClient].filter(Boolean);

  pubClient = undefined;
  subClient = undefined;

  await Promise.all(
    clients.map(client => client.quit())
  );
}

export function initializeSocket(server) {
  ensureRedisClients();

  io = new Server(server, {
    cors: {
      origin: [
        'http://localhost:3000',
        'http://localhost:5173'
      ],
      credentials: true
    }
  });

  io.adapter(createAdapter(pubClient, subClient));

  io.use(authenticateSocket);

  io.on('connection', socket => {
    const userId = socket.user.id;
    let presenceRegistered = false;
    let heartbeatTimer;

    socket.join(`user:${userId}`);

    socket.emit('connection:ready', {
      userId,
      message: 'WebSocket connection established'
    });

    const handleDisconnect = async () => {
      clearInterval(heartbeatTimer);

      if (!presenceRegistered) return;

      presenceRegistered = false;

      try {
        const becameOffline = await unregisterSocket(
          userId,
          socket.id
        );

        if (becameOffline) {
          io.emit('user:offline', {
            userId,
            status: 'offline',
            lastSeen: new Date().toISOString()
          });
        }
      } catch (error) {
        process.stderr.write(
          `Presence disconnect error: ${error.message}\n`
        );
      }
    };

    socket.on('disconnect', () => {
      void handleDisconnect();

      process.stdout.write(
        `WebSocket disconnected: user ${userId}\n`
      );
    });

    void (async () => {
      try {
        const becameOnline = await registerSocket(
          userId,
          socket.id
        );

        presenceRegistered = true;

        if (!socket.connected) {
          await handleDisconnect();
          return;
        }

        if (becameOnline) {
          io.emit('user:online', {
            userId,
            status: 'online',
            lastSeen: null
          });
        }

        heartbeatTimer = setInterval(async () => {
          try {
            await refreshSocket(userId, socket.id);
          } catch (error) {
            process.stderr.write(
              `Presence heartbeat error: ${error.message}\n`
            );
          }
        }, getPresenceHeartbeatInterval());

        heartbeatTimer.unref();
      } catch (error) {
        process.stderr.write(
          `Presence registration error: ${error.message}\n`
        );
      }
    })();

    socket.on('events:recover', async (payload, acknowledge) => {
      if (!await checkRateLimit(socket, 'events:recover', acknowledge)) {
        return;
      }

      try {
        const lastEventId = payload?.lastEventId ?? '0';

        const projectWhere = socket.user.role === 'ADMIN'
          ? {}
          : {
              OR: [
                { createdById: userId },
                { members: { some: { userId } } }
              ]
            };

        const projects = await prisma.project.findMany({
          where: projectWhere,
          select: { id: true }
        });

        const result = await getMissedEvents({
          userId,
          projectIds: projects.map(project => project.id),
          lastEventId
        });

        sendAcknowledgement(acknowledge, {
          success: true,
          events: result.events,
          hasMore: result.hasMore
        });
      } catch (error) {
        process.stderr.write(
          `Event recovery error: ${error.message}\n`
        );

        sendAcknowledgement(acknowledge, {
          success: false,
          code: 'EVENT_RECOVERY_FAILED',
          message: 'Не вдалося відновити пропущені події'
        });
      }
    });

    socket.on('project:join', async (payload, acknowledge) => {
      if (!await checkRateLimit(socket, 'project:join', acknowledge)) {
        return;
      }

      try {
        const projectId = Number(payload?.projectId);

        if (!Number.isSafeInteger(projectId) || projectId <= 0) {
          return sendAcknowledgement(acknowledge, {
            success: false,
            code: 'INVALID_PROJECT_ID',
            message: 'Некоректний ID проєкту'
          });
        }

        const where = { id: projectId };

        if (socket.user.role !== 'ADMIN') {
          where.OR = [
            { createdById: userId },
            { members: { some: { userId } } }
          ];
        }

        const project = await prisma.project.findFirst({
          where,
          select: { id: true }
        });

        if (!project) {
          return sendAcknowledgement(acknowledge, {
            success: false,
            code: 'PROJECT_ACCESS_DENIED',
            message: 'Проєкт не знайдено або доступ заборонено'
          });
        }

        const room = getProjectRoom(projectId);

        await socket.join(room);

        sendAcknowledgement(acknowledge, {
          success: true,
          projectId,
          room
        });
      } catch (error) {
        process.stderr.write(
          `Socket project join error: ${error.message}\n`
        );

        sendAcknowledgement(acknowledge, {
          success: false,
          code: 'INTERNAL_ERROR',
          message: 'Не вдалося приєднатися до кімнати проєкту'
        });
      }
    });

    socket.on('project:leave', async (payload, acknowledge) => {
      if (!await checkRateLimit(socket, 'project:leave', acknowledge)) {
        return;
      }

      const projectId = Number(payload?.projectId);

      if (!Number.isSafeInteger(projectId) || projectId <= 0) {
        return sendAcknowledgement(acknowledge, {
          success: false,
          code: 'INVALID_PROJECT_ID',
          message: 'Некоректний ID проєкту'
        });
      }

      await socket.leave(getProjectRoom(projectId));

      sendAcknowledgement(acknowledge, {
        success: true,
        projectId
      });
    });

    process.stdout.write(
      `WebSocket connected: user ${userId}\n`
    );
  });

  return io;
}

export function emitProjectEvent(projectId, event, payload) {
  return persistAndEmit(
    getProjectRoom(projectId),
    event,
    payload
  );
}

export function emitUserEvent(userId, event, payload) {
  return persistAndEmit(
    `user:${userId}`,
    event,
    payload
  );
}

export async function removeUserFromProjectRoom(userId, projectId) {
  if (!io) return false;

  const sockets = await io.in(`user:${userId}`).fetchSockets();
  const room = getProjectRoom(projectId);

  await Promise.all(
    sockets.map(socket => socket.leave(room)
  ));

  return true;
}

export function getSocketConnectionCount() {
    return io?.engine?.clientsCount || 0;
  }