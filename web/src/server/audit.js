import { prisma } from "./db.js";

/**
 * Journal d'activité de SaaCare Management (table audit_logs).
 * Chaque action sensible (validation, refus, rôles, sessions…) y laisse une trace : qui, quoi, quand, d'où.
 * Ne lève jamais : un échec d'écriture du journal ne doit pas bloquer l'action métier.
 */
export async function audit(ctx, action, { entityType = "", entityId = null, summary = "", meta = null } = {}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: ctx?.user?.id ?? null,
        action: String(action).slice(0, 64),
        entityType: String(entityType).slice(0, 64),
        entityId: Number.isInteger(entityId) ? entityId : null,
        summary: String(summary).slice(0, 500),
        meta: meta ?? undefined,
        ipAddress: ctx?.ip ? String(ctx.ip).slice(0, 45) : null,
        userAgent: ctx?.request?.headers?.get("user-agent")?.slice(0, 1000) ?? null,
      },
    });
  } catch (err) {
    console.warn(`[audit] ${action} : ${err?.message || err}`);
  }
}

export const auditEntry = (x) => ({
  id: x.id,
  action: x.action,
  entityType: x.entityType,
  entityId: x.entityId,
  summary: x.summary,
  meta: x.meta ?? null,
  ipAddress: x.ipAddress ?? "",
  createdAt: x.createdAt,
  actor: x.actor ? { id: x.actor.id, fullName: x.actor.fullName, email: x.actor.email } : null,
});
