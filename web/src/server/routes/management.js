import { z } from "zod";
import { audit, auditEntry } from "../audit.js";
import { listSessions } from "../auth.js";
import { prisma } from "../db.js";
import { HttpError, notFound, validate } from "../http.js";
import { PERMISSIONS, ROLES, accessOf } from "../rbac.js";

/**
 * SaaCare Management : accès de l'agent connecté, profils internes (rôles), attribution des
 * profils à l'équipe, sessions et journal d'activité.
 */

const BRANCHES = ["kids-care", "wale", "home", "driver"];

async function staffAccess(userId) {
  const [roles, staff] = await Promise.all([
    prisma.userRole.findMany({ where: { userId }, include: { role: true }, orderBy: { id: "asc" } }),
    prisma.staffProfile.findUnique({ where: { userId } }),
  ]);
  return {
    roles: roles.map((r) => ({ key: r.role.key, name: r.role.name, scope: r.scope })),
    staff: staff ? { department: staff.department, jobTitle: staff.jobTitle, branch: staff.branch } : { department: "", jobTitle: "", branch: "" },
  };
}

export function registerManagementRoutes(r) {
  /** Ce que l'agent connecté peut voir et faire : sert à composer le menu du back-office. */
  r.get("/acces", async (ctx) => {
    const a = await accessOf(ctx);
    return {
      isSuperAdmin: Boolean(ctx.user.isSuperAdmin),
      all: a.all,
      permissions: [...a.permissions],
      roles: a.roles,
      scopes: Object.fromEntries([...a.scopes].filter(([, v]) => v).map(([k, v]) => [k, [...v]])),
    };
  });

  /* Profils internes --------------------------------------------------------- */

  r.get(
    "/roles",
    async () => {
      const roles = await prisma.role.findMany({ include: { permissions: { include: { permission: true } }, _count: { select: { users: true } } } });
      const order = Object.fromEntries(ROLES.map((x, i) => [x.key, i]));
      return {
        roles: roles
          .sort((a, b) => (order[a.key] ?? 99) - (order[b.key] ?? 99))
          .map((x) => ({
            key: x.key,
            name: x.name,
            description: x.description,
            scoped: Boolean(ROLES.find((d) => d.key === x.key)?.scoped),
            members: x._count.users,
            permissions: x.permissions.map((p) => p.permission.key),
          })),
        permissions: PERMISSIONS.map(([key, module, label]) => ({ key, module, label })),
        branches: BRANCHES,
      };
    },
    { perm: "settings.manage" },
  );

  r.get(
    "/utilisateurs/:id/acces",
    async (ctx) => {
      const user = await prisma.user.findUnique({ where: { id: ctx.id() } });
      if (!user) throw notFound("Utilisateur introuvable.");
      return { ...(await staffAccess(user.id)), sessions: await listSessions(user.id) };
    },
    { perm: "settings.manage" },
  );

  r.put(
    "/utilisateurs/:id/acces",
    async (ctx) => {
      const data = validate(
        z.object({
          roles: z
            .array(z.object({ key: z.string().max(64), scope: z.string().max(64).optional().default("") }), { error: "Profils invalides." })
            .max(11),
          staff: z
            .object({
              department: z.string().trim().max(64).optional().default(""),
              jobTitle: z.string().trim().max(120).optional().default(""),
              branch: z.string().trim().max(64).optional().default(""),
            })
            .optional(),
        }),
        await ctx.body(),
      );
      const user = await prisma.user.findUnique({ where: { id: ctx.id() } });
      if (!user) throw notFound("Utilisateur introuvable.");
      if (user.role !== "admin") throw new HttpError(422, "Seuls les membres de l'équipe SaaCare peuvent recevoir un profil interne.");

      const keys = [...new Set(data.roles.map((x) => x.key))];
      const known = await prisma.role.findMany({ where: { key: { in: keys } } });
      if (known.length !== keys.length) throw new HttpError(422, "Profil inconnu.");
      const byKey = Object.fromEntries(known.map((x) => [x.key, x]));
      const wanted = data.roles.map((x) => {
        const def = ROLES.find((d) => d.key === x.key);
        const scope = def?.scoped ? x.scope : "";
        if (def?.scoped && !BRANCHES.includes(scope)) throw new HttpError(422, `Choisissez la branche du profil « ${def.name} ».`);
        return { roleId: byKey[x.key].id, scope };
      });
      if (!ctx.user.isSuperAdmin && keys.includes("super_admin")) {
        throw new HttpError(403, "Seul le super-administrateur peut attribuer ce profil.");
      }
      if (user.id === ctx.user.id && !ctx.user.isSuperAdmin) {
        throw new HttpError(403, "Vous ne pouvez pas modifier vos propres profils.");
      }

      const before = await staffAccess(user.id);
      await prisma.$transaction([
        prisma.userRole.deleteMany({ where: { userId: user.id } }),
        prisma.userRole.createMany({ data: wanted.map((w) => ({ userId: user.id, ...w })), skipDuplicates: true }),
        ...(data.staff
          ? [prisma.staffProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data.staff }, update: data.staff })]
          : []),
      ]);
      const after = await staffAccess(user.id);
      await audit(ctx, "access.update", {
        entityType: "user",
        entityId: user.id,
        summary: `Profils de ${user.fullName} : ${after.roles.map((x) => x.name + (x.scope ? ` (${x.scope})` : "")).join(", ") || "aucun"}`,
        meta: { before: before.roles, after: after.roles },
      });
      return { ...after, sessions: await listSessions(user.id) };
    },
    { perm: "settings.manage", limit: [30, 60, "access-write"] },
  );

  /* Sessions d'un utilisateur ------------------------------------------------- */

  r.delete(
    "/utilisateurs/:id/sessions",
    async (ctx) => {
      const user = await prisma.user.findUnique({ where: { id: ctx.id() } });
      if (!user) throw notFound("Utilisateur introuvable.");
      const keep = user.id === ctx.user.id ? ctx.tokenId : null;
      const { count } = await prisma.accessToken.deleteMany({ where: { tokenableId: user.id, ...(keep ? { id: { not: keep } } : {}) } });
      await audit(ctx, "session.revoke_user", { entityType: "user", entityId: user.id, summary: `${count} session(s) de ${user.fullName} fermée(s)` });
      return { ok: true, revoked: count, sessions: await listSessions(user.id, keep) };
    },
    { perm: "settings.manage", limit: [20, 60, "sensitive"] },
  );

  /* Journal d'activité ---------------------------------------------------------- */

  r.get(
    "/journal",
    async (ctx) => {
      const before = Number(ctx.query.get("before")) || null;
      const action = (ctx.query.get("action") || "").slice(0, 64);
      const where = {
        ...(before ? { id: { lt: before } } : {}),
        ...(action ? { action: { startsWith: action } } : {}),
      };
      const rows = await prisma.auditLog.findMany({ where, include: { actor: true }, orderBy: { id: "desc" }, take: 51 });
      return { items: rows.slice(0, 50).map(auditEntry), next: rows.length > 50 ? rows[49].id : null };
    },
    { perm: "audit.view" },
  );
}
