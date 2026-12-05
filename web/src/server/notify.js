import { prisma } from "./db.js";
import { pushToUsers } from "./push.js";

/** Notification in-app (cloche de l'espace et de l'application mobile) + push instantané. */
export async function notify(userId, { title, body = "", type = "info", link = "" }) {
  if (!userId) return null;
  const n = await prisma.appNotification.create({ data: { userId, title, body, type, link } });
  await pushToUsers([userId], n);
  return n;
}

/**
 * Alerte l'équipe. Avec `permission`, seuls les membres qui la détiennent (super-admins compris)
 * sont prévenus ; un membre sans profil attribué n'est jamais alerté pour un module restreint.
 */
export async function notifyAdmins({ title, body = "", type = "info", link = "", permission = "" }) {
  const where = { role: "admin" };
  if (permission) {
    where.OR = [
      { isSuperAdmin: true },
      { userRoles: { some: { role: { OR: [{ key: "super_admin" }, { permissions: { some: { permission: { key: permission } } } }] } } } },
    ];
  }
  const admins = await prisma.user.findMany({ where, select: { id: true } });
  if (!admins.length) return;
  const rows = await prisma.appNotification.createManyAndReturn({
    data: admins.map((a) => ({ userId: a.id, title, body, type, link })),
  });
  await Promise.all(rows.map((n) => pushToUsers([n.userId], n)));
}
