import prisma from '../config/database.js';
import { enqueueNotificationBatch } from '../queues/notification.queue.js';

export async function createNotifications({
  userIds,
  actorId,
  projectId = null,
  type,
  priority = 'NORMAL',
  title,
  message,
  data = null
}) {
  try {
    const recipients = [...new Set(userIds)]
      .filter(userId => Number.isInteger(userId) && userId !== actorId);

    if (!recipients.length) return [];

    const notifications = await prisma.notification.createManyAndReturn({
      data: recipients.map(userId => ({
        userId,
        projectId,
        type,
        priority,
        title,
        message,
        ...(data !== null ? { data } : {})
      })),
      select: {
        id: true,
        userId: true,
        projectId: true,
        type: true,
        priority: true,
        title: true,
        message: true,
        data: true,
        readAt: true,
        createdAt: true
      }
    });

    try {
      await enqueueNotificationBatch(notifications);
    } catch (error) {
      process.stderr.write(
        `Notification queue error: ${error.message}\n`
      );
    }

    return notifications;
  } catch (error) {
    process.stderr.write(
      `Notification creation error: ${error.message}\n`
    );
    return [];
  }
}
