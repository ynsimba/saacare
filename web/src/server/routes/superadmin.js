import { z } from "zod";
import { prisma } from "../db.js";
import { audit } from "../audit.js";
import { hashPassword, verifyPassword } from "../auth.js";
import { HttpError, bool, notFound, optStr, reqStr, validate } from "../http.js";
import { initialsOf } from "../identity.js";
import { deleteApplicationDocuments } from "../media.js";
import * as S from "../serializers.js";
import { monthKey } from "../util.js";

const PURGE_CONFIRMATION = "SUPPRIMER TOUT";

/** Tables exportées / comptées (nom SQL → délégué Prisma). */
const DATA_TABLES = {
  order_trip_points: "orderTripPoint",
  order_trips: "orderTrip",
  payments: "payment",
  provider_payouts: "providerPayout",
  messages: "message",
  notifications: "appNotification",
  client_favorites: "clientFavorite",
  orders: "order",
  provider_profiles: "providerProfile",
  provider_reviews: "providerReview",
  provider_availability_slots: "providerAvailabilitySlot",
  appointments: "appointment",
  mission_notes: "missionNote",
  login_logs: "loginLog",
  service_tariffs: "serviceTariff",
  service_requests: "serviceRequest",
  quote_requests: "quoteRequest",
  applications: "application",
  application_events: "applicationEvent",
  interviews: "interview",
  kyc_verifications: "kycVerification",
  user_roles: "userRole",
  staff_profiles: "staffProfile",
  audit_logs: "auditLog",
  users: "user",
};

export function registerSuperAdminRoutes(r) {
  r.get("/utilisateurs", async () => ({
    items: (await prisma.user.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] })).map(S.adminUser),
  }));

  r.post("/utilisateurs", async (ctx) => {
    const data = validate(
      z.object({
        fullName: reqStr(255, "Le nom complet est obligatoire."),
        email: z.string({ error: "L’e-mail est obligatoire." }).trim().toLowerCase().email("Indiquez une adresse e-mail valide.").max(255),
        password: z.string({ error: "Le mot de passe est obligatoire." }).min(8, "Le mot de passe doit contenir au moins 8 caractères.").max(72),
        role: z.enum(["client", "prestataire", "admin"], { error: "Le rôle est invalide." }),
        isSuperAdmin: bool().optional(),
        phone: optStr(50),
        commune: optStr(120),
      }),
      await ctx.body(),
    );
    if (await prisma.user.findUnique({ where: { email: data.email }, select: { id: true } })) {
      throw new HttpError(422, "Un compte existe déjà avec cet e-mail.", { details: { email: ["Un compte existe déjà avec cet e-mail."] } });
    }
    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          fullName: data.fullName,
          email: data.email,
          password: await hashPassword(data.password),
          role: data.role,
          isSuperAdmin: data.role === "admin" && Boolean(data.isSuperAdmin),
          phone: data.phone ?? "",
          commune: data.commune ?? "",
        },
      });
      if (data.role === "prestataire") {
        const [first, ...rest] = data.fullName.trim().split(/\s+/);
        const last = rest.join(" ");
        await tx.providerProfile.create({
          data: { userId: u.id, status: "pending", firstName: first, lastName: last, initials: initialsOf(first, last || first), zones: data.commune ? [data.commune] : [] },
        });
      }
      return u;
    });
    await audit(ctx, "user.create", { entityType: "user", entityId: user.id, summary: `Compte créé : ${user.fullName} (${user.role})` });
    return [{ item: S.adminUser(user) }, 201];
  });

  r.patch("/utilisateurs/:id", async (ctx) => {
    const raw = await ctx.body();
    const data = validate(
      z.object({
        role: z.enum(["client", "prestataire", "admin"]).optional(),
        isSuperAdmin: bool().optional(),
        fullName: z.string().trim().min(1).max(255).optional(),
        phone: z.string().max(50).nullable().optional(),
      }),
      raw,
    );
    const user = await prisma.user.findUnique({ where: { id: ctx.id() } });
    if (!user) throw notFound("Utilisateur introuvable.");
    if (user.id === ctx.user.id && data.isSuperAdmin === false) {
      throw new HttpError(422, "Vous ne pouvez pas retirer votre propre statut super-admin.");
    }
    const patch = {};
    const role = data.role ?? user.role;
    if (data.role) {
      patch.role = data.role;
      if (data.role !== "admin") patch.isSuperAdmin = false;
    }
    if (data.isSuperAdmin !== undefined && role === "admin") patch.isSuperAdmin = data.isSuperAdmin;
    if (data.fullName) patch.fullName = data.fullName;
    if ("phone" in raw) patch.phone = data.phone ?? "";
    const updated = await prisma.user.update({ where: { id: user.id }, data: patch });
    if (updated.role === "prestataire") {
      const has = await prisma.providerProfile.findUnique({ where: { userId: updated.id }, select: { id: true } });
      if (!has) await prisma.providerProfile.create({ data: { userId: updated.id, status: "pending", initials: initialsOf(updated.fullName, updated.fullName) } });
    }
    const changed = Object.keys(patch).filter((k) => patch[k] !== user[k]);
    if (changed.length) {
      // Un compte qui perd l'accès à l'équipe perd aussi ses sessions ouvertes.
      if (user.role === "admin" && updated.role !== "admin") {
        await prisma.accessToken.deleteMany({ where: { tokenableId: user.id } });
      }
      await audit(ctx, "user.update", {
        entityType: "user",
        entityId: user.id,
        summary: `Compte modifié : ${updated.fullName} (${changed.join(", ")})`,
        meta: Object.fromEntries(changed.map((k) => [k, { from: user[k], to: patch[k] }])),
      });
    }
    return { item: S.adminUser(updated) };
  });

  const deleteUser = async (ctx) => {
    const user = await prisma.user.findUnique({ where: { id: ctx.id() } });
    if (!user) throw notFound("Utilisateur introuvable.");
    if (user.id === ctx.user.id) throw new HttpError(422, "Vous ne pouvez pas supprimer votre propre compte.");
    if (user.isSuperAdmin) {
      const others = await prisma.user.count({ where: { isSuperAdmin: true, id: { not: user.id } } });
      if (others < 1) throw new HttpError(422, "Impossible de supprimer le dernier super-admin.");
    }
    const snapshot = S.adminUser(user);
    const profile = await prisma.providerProfile.findUnique({ where: { userId: user.id }, select: { applicationDocuments: true } });
    await prisma.user.delete({ where: { id: user.id } });
    await deleteApplicationDocuments(profile?.applicationDocuments);
    await audit(ctx, "user.delete", { entityType: "user", entityId: null, summary: `Compte supprimé : ${snapshot.fullName} (#${snapshot.id}, ${snapshot.role})` });
    return { ok: true, item: snapshot };
  };
  r.post("/utilisateurs/:id/supprimer", deleteUser);
  r.delete("/utilisateurs/:id", deleteUser);

  r.get("/journal-connexions", async () => {
    const rows = await prisma.loginLog.findMany({ include: { user: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 200 });
    return {
      items: rows.map((log) => ({
        id: log.id,
        email: log.email,
        role: log.role,
        success: log.success,
        ipAddress: log.ipAddress,
        userAgent: log.userAgent,
        method: log.method,
        user: log.user ? { id: log.user.id, fullName: log.user.fullName } : null,
        createdAt: log.createdAt?.toISOString() ?? null,
      })),
    };
  });

  r.get("/comptabilite", async () => {
    const since = new Date();
    since.setUTCMonth(since.getUTCMonth() - 11, 1);
    since.setUTCHours(0, 0, 0, 0);
    const [byMethodRaw, paid12, recent, revenue, paidCount, pending, ordersTotal, avg, payoutsPaid, payoutsDue] = await Promise.all([
      prisma.payment.groupBy({ by: ["method"], where: { status: "paye" }, _count: true, _sum: { amount: true } }),
      prisma.payment.findMany({ where: { status: "paye", createdAt: { gte: since } }, select: { createdAt: true, amount: true } }),
      prisma.payment.findMany({ include: { client: true, order: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 30 }),
      prisma.payment.aggregate({ where: { status: "paye" }, _sum: { amount: true } }),
      prisma.payment.count({ where: { status: "paye" } }),
      prisma.payment.aggregate({ where: { status: "en_attente" }, _sum: { amount: true }, _count: true }),
      prisma.order.count(),
      prisma.payment.aggregate({ where: { status: "paye" }, _avg: { amount: true } }),
      prisma.providerPayout.aggregate({ where: { status: "verse" }, _sum: { amount: true, commission: true } }),
      prisma.providerPayout.aggregate({ where: { status: "a_verser" }, _sum: { amount: true } }),
    ]);
    const months = new Map();
    for (const p of paid12) {
      const k = monthKey(p.createdAt);
      const m = months.get(k) || { month: k, count: 0, amount: 0 };
      m.count += 1;
      m.amount += p.amount;
      months.set(k, m);
    }
    return {
      summary: {
        revenue: revenue._sum.amount ?? 0,
        paidCount,
        pendingAmount: pending._sum.amount ?? 0,
        pendingCount: pending._count,
        ordersTotal,
        avgTicket: Math.round(avg._avg.amount ?? 0),
        payoutsPaid: payoutsPaid._sum.amount ?? 0,
        payoutsDue: payoutsDue._sum.amount ?? 0,
        commissionEarned: payoutsPaid._sum.commission ?? 0,
      },
      byMethod: byMethodRaw.map((g) => ({ method: g.method || "autre", count: g._count, amount: g._sum.amount ?? 0 })),
      byMonth: [...months.values()].sort((a, b) => a.month.localeCompare(b.month)),
      recent: recent.map((p) => ({
        id: p.id,
        reference: p.reference,
        amount: p.amount,
        method: p.method,
        status: p.status,
        orderReference: p.order?.reference ?? null,
        client: p.client?.fullName ?? null,
        createdAt: p.createdAt?.toISOString() ?? null,
      })),
    };
  });

  r.get("/statistiques", async () => {
    const week = new Date(Date.now() - 7 * 86_400_000);
    const [users, usersByRole, providersByStatus, ordersByStatus, logins, failed, newUsers, newOrders, revenue] = await Promise.all([
      prisma.user.count(),
      prisma.user.groupBy({ by: ["role"], _count: true }),
      prisma.providerProfile.groupBy({ by: ["status"], _count: true }),
      prisma.order.groupBy({ by: ["status"], _count: true }),
      prisma.loginLog.count({ where: { success: true, createdAt: { gte: week } } }),
      prisma.loginLog.count({ where: { success: false, createdAt: { gte: week } } }),
      prisma.user.count({ where: { createdAt: { gte: week } } }),
      prisma.order.count({ where: { createdAt: { gte: week } } }),
      prisma.payment.aggregate({ where: { status: "paye" }, _sum: { amount: true } }),
    ]);
    const toMap = (rows, key) => Object.fromEntries(rows.map((g) => [g[key], g._count]));
    return {
      kpis: [
        { label: "Utilisateurs", value: users },
        { label: "Nouveaux (7 j)", value: newUsers },
        { label: "Commandes (7 j)", value: newOrders },
        { label: "Connexions OK (7 j)", value: logins },
        { label: "Échecs login (7 j)", value: failed },
        { label: "CA encaissé", value: revenue._sum.amount ?? 0 },
      ],
      usersByRole: toMap(usersByRole, "role"),
      providersByStatus: toMap(providersByStatus, "status"),
      ordersByStatus: toMap(ordersByStatus, "status"),
    };
  });

  r.get("/donnees", async () => {
    const counts = {};
    for (const [table, delegate] of Object.entries(DATA_TABLES)) counts[table] = await prisma[delegate].count();
    return { counts, totalRows: Object.values(counts).reduce((a, b) => a + b, 0), purgeConfirmation: PURGE_CONFIRMATION };
  });

  r.get("/donnees/backup", async (ctx) => {
    const tables = {};
    for (const [table, delegate] of Object.entries(DATA_TABLES)) {
      const rows = await prisma[delegate].findMany({ orderBy: { id: "asc" } });
      // Les empreintes de mot de passe ne sortent jamais de la base.
      tables[table] = table === "users" ? rows.map(({ password, ...u }) => ({ ...u, hasPassword: Boolean(password) })) : rows;
    }
    const now = new Date();
    const payload = {
      meta: {
        app: "SaaCare",
        version: 2,
        exportedAt: now.toISOString(),
        exportedBy: { id: ctx.user.id, email: ctx.user.email, fullName: ctx.user.fullName },
        tables: Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length])),
      },
      tables,
    };
    await audit(ctx, "data.backup", { summary: "Sauvegarde complète téléchargée" });
    const stamp = now.toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");
    return new Response(JSON.stringify(payload, (_, v) => (typeof v === "bigint" ? Number(v) : v), 2), {
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        "Content-Disposition": `attachment; filename="saacare-backup-${stamp}.json"`,
      },
    });
  });

  r.post("/donnees/purge", async (ctx) => {
    const data = validate(z.object({ confirmation: z.string(), password: z.string() }), await ctx.body());
    if (data.confirmation.trim() !== PURGE_CONFIRMATION) {
      throw new HttpError(422, `Confirmation incorrecte. Saisissez exactement : ${PURGE_CONFIRMATION}`);
    }
    if (!(await verifyPassword(data.password, ctx.user.password))) throw new HttpError(422, "Mot de passe incorrect.");
    const actorId = ctx.user.id;
    const deleted = {};
    await prisma.$transaction(async (tx) => {
      deleted.order_trip_points = (await tx.orderTripPoint.deleteMany()).count;
      deleted.order_trips = (await tx.orderTrip.deleteMany()).count;
      deleted.mission_notes = (await tx.missionNote.deleteMany()).count;
      deleted.provider_payouts = (await tx.providerPayout.deleteMany()).count;
      deleted.payments = (await tx.payment.deleteMany()).count;
      deleted.provider_reviews = (await tx.providerReview.deleteMany()).count;
      deleted.messages = (await tx.message.deleteMany()).count;
      deleted.notifications = (await tx.appNotification.deleteMany()).count;
      deleted.client_favorites = (await tx.clientFavorite.deleteMany()).count;
      deleted.orders = (await tx.order.deleteMany()).count;
      deleted.provider_availability_slots = (await tx.providerAvailabilitySlot.deleteMany()).count;
      deleted.provider_profiles = (await tx.providerProfile.deleteMany()).count;
      deleted.appointments = (await tx.appointment.deleteMany()).count;
      deleted.login_logs = (await tx.loginLog.deleteMany()).count;
      deleted.personal_access_tokens = (await tx.accessToken.deleteMany({ where: { tokenableId: { not: actorId } } })).count;
      deleted.password_reset_tokens = (await tx.passwordResetToken.deleteMany()).count;
      deleted.users = (await tx.user.deleteMany({ where: { id: { not: actorId } } })).count;
    });
    await audit(ctx, "data.purge", { summary: "Purge complète des données", meta: deleted });
    return {
      ok: true,
      message: "Toutes les données ont été supprimées. Votre compte super-admin a été conservé.",
      deleted,
      retainedUser: S.adminUser(await prisma.user.findUnique({ where: { id: actorId } })),
    };
  }, { limit: [3, 60, "purge"] });
}
