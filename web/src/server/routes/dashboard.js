import { auditEntry } from "../audit.js";
import { prisma } from "../db.js";
import { can } from "../rbac.js";
import { TRIP } from "../tracking.js";
import { LABEL, STAGES, STALE_DAYS, scopeWhere } from "./recruitment.js";

/**
 * Tableau de bord de SaaCare Management : un bloc par module, renvoyé seulement si l'agent
 * a la permission correspondante (le reste de la réponse est null).
 */

const DAY = 86_400_000;
const ACTIVE = { notIn: ["available", "rejected"] };
const WEEKS = 8;

/** Lundi 00:00 UTC de la semaine de `d`. */
function weekStart(d) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x;
}

async function recruitmentBlock(ctx, now) {
  const base = await scopeWhere(ctx);
  const firstWeek = weekStart(new Date(now - (WEEKS - 1) * 7 * DAY));
  const staleBefore = new Date(now - STALE_DAYS * DAY);
  const [grouped, created, newCount, staleCount, interviews, staleRows, activated] = await Promise.all([
    prisma.application.groupBy({ by: ["stage"], where: base, _count: { _all: true } }),
    prisma.application.findMany({ where: { ...base, createdAt: { gte: firstWeek } }, select: { createdAt: true } }),
    prisma.application.count({ where: { ...base, createdAt: { gte: new Date(now - 30 * DAY) } } }),
    prisma.application.count({ where: { ...base, stage: ACTIVE, stageChangedAt: { lt: staleBefore } } }),
    prisma.interview.findMany({
      where: { status: "planned", scheduledAt: { gte: new Date(now), lt: new Date(now + 7 * DAY) }, application: base },
      include: { application: { include: { user: true } }, interviewer: true },
      orderBy: { scheduledAt: "asc" },
      take: 5,
    }),
    prisma.application.findMany({
      where: { ...base, stage: ACTIVE, stageChangedAt: { lt: staleBefore } },
      include: { user: true, providerProfile: true },
      orderBy: { stageChangedAt: "asc" },
      take: 5,
    }),
    prisma.application.findMany({
      where: { ...base, activatedAt: { not: null, gte: new Date(now - 180 * DAY) } },
      select: { createdAt: true, activatedAt: true },
    }),
  ]);

  const counts = Object.fromEntries(grouped.map((g) => [g.stage, g._count._all]));
  const hired = (counts.activation || 0) + (counts.available || 0);
  const decided = hired + (counts.rejected || 0);
  const delays = activated.filter((a) => a.createdAt).map((a) => (a.activatedAt - a.createdAt) / DAY);

  const weekly = Array.from({ length: WEEKS }, (_, i) => {
    const start = new Date(firstWeek.getTime() + i * 7 * DAY);
    const end = start.getTime() + 7 * DAY;
    return { week: start.toISOString().slice(0, 10), count: created.filter((c) => c.createdAt >= start && c.createdAt < end).length };
  });

  return {
    kpis: {
      active: STAGES.filter((s) => s.key !== "available").reduce((n, s) => n + (counts[s.key] || 0), 0),
      new30: newCount,
      stale: staleCount,
      staleDays: STALE_DAYS,
      interviews7: interviews.length,
      conversion: decided ? Math.round((hired / decided) * 100) : null,
      avgDaysToActivation: delays.length ? Math.round(delays.reduce((a, b) => a + b, 0) / delays.length) : null,
      available: counts.available || 0,
      rejected: counts.rejected || 0,
    },
    funnel: STAGES.map((s) => ({ key: s.key, label: s.label, count: counts[s.key] || 0 })),
    weekly,
    interviews: interviews.map((i) => ({
      id: i.id,
      applicationId: i.applicationId,
      scheduledAt: i.scheduledAt,
      mode: i.mode,
      candidate: i.application?.user?.fullName ?? "",
      interviewer: i.interviewer?.fullName ?? "",
    })),
    stale: staleRows.map((a) => ({
      id: a.id,
      candidate: a.user?.fullName ?? "",
      metier: a.providerProfile?.metier ?? "",
      stage: a.stage,
      stageLabel: LABEL[a.stage] ?? a.stage,
      days: a.stageChangedAt ? Math.floor((now - a.stageChangedAt) / DAY) : null,
    })),
  };
}

async function providersBlock() {
  const [byStatus, byDomain] = await Promise.all([
    prisma.providerProfile.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.providerProfile.groupBy({ by: ["domain"], where: { status: "approved" }, _count: { _all: true } }),
  ]);
  const status = Object.fromEntries(byStatus.map((g) => [g.status, g._count._all]));
  return {
    total: byStatus.reduce((n, g) => n + g._count._all, 0),
    approved: status.approved || 0,
    pending: status.pending || 0,
    suspended: (status.suspended || 0) + (status.banned || 0),
    byDomain: byDomain
      .map((g) => ({ domain: g.domain || "autre", count: g._count._all }))
      .sort((a, b) => b.count - a.count),
  };
}

async function operationsBlock() {
  const [open, toAssign, offers, live, leads] = await Promise.all([
    prisma.order.count({ where: { status: { notIn: ["annulee", "terminee"] } } }),
    prisma.order.count({ where: { status: "nouvelle" } }),
    prisma.order.count({ where: { status: "proposee" } }),
    prisma.orderTrip.count({ where: { status: TRIP.EN_ROUTE } }),
    prisma.serviceRequest.count({ where: { status: "nouvelle" } }),
  ]);
  return { open, toAssign, offers, live, leads };
}

async function financeBlock(now) {
  const [revenue, due, pending] = await Promise.all([
    prisma.payment.aggregate({ where: { status: "paye", createdAt: { gte: new Date(now - 30 * DAY) } }, _sum: { amount: true } }),
    prisma.providerPayout.aggregate({ where: { status: "a_verser" }, _sum: { amount: true }, _count: true }),
    prisma.payment.count({ where: { status: "en_attente" } }),
  ]);
  return {
    revenue30: revenue._sum.amount ?? 0,
    payoutsDue: due._sum.amount ?? 0,
    payoutsDueCount: due._count,
    pendingPayments: pending,
  };
}

export function registerDashboardRoutes(r) {
  r.get("/tableau-de-bord", async (ctx) => {
    const now = Date.now();
    const [recruitment, providers, operations, finance, audit] = await Promise.all([
      can(ctx, "recruitment.view"),
      Promise.all([can(ctx, "providers.view"), can(ctx, "recruitment.view")]).then((x) => x.some(Boolean)),
      Promise.all([can(ctx, "requests.view"), can(ctx, "planning.view")]).then((x) => x.some(Boolean)),
      can(ctx, "billing.view"),
      can(ctx, "audit.view"),
    ]);
    const [rec, prov, ops, fin, activity] = await Promise.all([
      recruitment ? recruitmentBlock(ctx, now) : null,
      providers ? providersBlock() : null,
      operations ? operationsBlock() : null,
      finance ? financeBlock(now) : null,
      audit
        ? prisma.auditLog.findMany({ include: { actor: true }, orderBy: { id: "desc" }, take: 6 }).then((rows) => rows.map(auditEntry))
        : null,
    ]);
    return { generatedAt: new Date(now), recruitment: rec, providers: prov, operations: ops, finance: fin, activity };
  });
}
