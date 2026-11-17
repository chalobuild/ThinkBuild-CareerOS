import { prisma } from '../config/db';

export async function notify(userId: string, title: string, body?: string, link?: string) {
  await prisma.notification.create({ data: { userId, title, body, link } });
}

export async function notifyMany(userIds: string[], title: string, body?: string, link?: string) {
  if (!userIds.length) return;
  await prisma.notification.createMany({ data: userIds.map((userId) => ({ userId, title, body, link })) });
}
