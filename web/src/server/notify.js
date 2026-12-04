import { prisma } from "./db.js";
import { pushToUsers } from "./push.js";

/** Notification in-app (cloche de l'espace et de l'application mobile) + push instantané. */
export async function notify(userId, { title, body = "", type = "info", link = "" }) {
  if (!userId) return null;
  const n = await prisma.appNotification.create({ data: { userId, title, body, type, link } });
  await pushToUsers([userId], n);
  return n;
}

export async function notifyAdmins({ title, body = "", type = "info", link = "" }) {
  const admins = await prisma.user.findMany({ where: { role: "admin" }, select: { id: true } });
  if (!admins.length) return;
  const rows = await prisma.appNotification.createManyAndReturn({
    data: admins.map((a) => ({ userId: a.id, title, body, type, link })),
  });
  await Promise.all(rows.map((n) => pushToUsers([n.userId], n)));
}
