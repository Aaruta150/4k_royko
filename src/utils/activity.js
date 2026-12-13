import { prisma } from '../db.js';

export async function logActivity({ action, userId, projectId, taskId = null, details = null }) {
  return prisma.activityLog.create({ data: { action, userId, projectId, taskId, details } });
}

export async function logSecurityEvent({ action, userId = null, details = null }) {
  if (!userId) return null;
  return prisma.securityLog.create({ data: { action, userId, details } });
}
