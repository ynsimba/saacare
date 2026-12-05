import { z } from "zod";
import { audit } from "../audit.js";
import { prisma } from "../db.js";
import { HttpError, notFound, optInt, optStr, validate } from "../http.js";
import { ensureProviderIdentity } from "../identity.js";
import { mailConfigured, sendMail } from "../mail.js";
import { notify } from "../notify.js";
import { can, requirePermission, scopeOf } from "../rbac.js";
import * as S from "../serializers.js";

/**
 * Module Recrutement de SaaCare Management : cycle de vie d'une candidature prestataire,
 * de la candidature en ligne à la disponibilité pour les missions. Les données saisies par le
 * candidat (profil prestataire) sont réutilisées telles quelles : aucune ressaisie.
 */

export const STAGES = [
  { key: "submitted", label: "Candidature en ligne" },
  { key: "screening", label: "Présélection RH" },
  { key: "interview", label: "Entretien" },
  { key: "kyc", label: "Vérification KYC" },
  { key: "academy", label: "Formation Saa Academy" },
  { key: "validation", label: "Validation et contractualisation" },
  { key: "activation", label: "Activation du compte" },
  { key: "available", label: "Disponible pour les missions" },
];
const STAGE_KEYS = STAGES.map((s) => s.key);
/** Un dossier sans changement d'étape depuis ce délai est « à relancer ». */
export const STALE_DAYS = 7;
export const LABEL = Object.fromEntries([...STAGES.map((s) => [s.key, s.label]), ["rejected", "Non retenue"]]);

/** Permissions acceptées pour faire entrer un dossier dans une étape (l'une suffit). */
const ENTER_PERMISSION = {
  screening: ["recruitment.manage"],
  interview: ["recruitment.manage"],
  kyc: ["recruitment.manage"],
  academy: ["compliance.kyc"],
  validation: ["academy.manage", "recruitment.manage"],
  activation: ["recruitment.approve"],
  available: ["recruitment.manage", "recruitment.approve"],
};

const INCLUDE = {
  user: true,
  providerProfile: { include: { user: true } },
  owner: true,
  approvedBy: true,
  kyc: { include: { verifiedBy: true } },
  interviews: { include: { interviewer: true }, orderBy: [{ scheduledAt: "desc" }] },
  events: { include: { actor: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
};

/** Texte libre : "" efface la valeur (contrairement à optStr). */
const notes = z.string().trim().max(5000).optional();

const person = (u) => (u ? { id: u.id, fullName: u.fullName, email: u.email } : null);
const escape = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const kinshasa = (d, opts = {}) => d.toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa", dateStyle: "long", timeStyle: "short", ...opts });

function listItem(a) {
  const p = a.providerProfile;
  return {
    id: a.id,
    stage: a.stage,
    stageLabel: LABEL[a.stage] ?? a.stage,
    stageChangedAt: a.stageChangedAt,
    createdAt: a.createdAt,
    source: a.source,
    owner: person(a.owner),
    candidate: {
      userId: a.userId,
      fullName: a.user?.fullName ?? "",
      email: a.user?.email ?? "",
      phone: a.user?.phone ?? "",
      commune: a.user?.commune ?? "",
    },
    provider: p ? { id: p.id, domain: p.domain, metier: p.metier, reference: p.reference ?? "", status: p.status } : null,
  };
}

function detail(a) {
  return {
    ...listItem(a),
    screeningScore: a.screeningScore,
    screeningNotes: a.screeningNotes ?? "",
    academyStatus: a.academyStatus,
    academyScore: a.academyScore,
    academyNotes: a.academyNotes ?? "",
    academyCompletedAt: a.academyCompletedAt,
    approvedBy: person(a.approvedBy),
    approvedAt: a.approvedAt,
    activatedAt: a.activatedAt,
    availableAt: a.availableAt,
    rejectedReason: a.rejectedReason ?? "",
    rejectedAt: a.rejectedAt,
    profile: a.providerProfile ? S.adminProvider(a.providerProfile, true) : null,
    kyc: a.kyc
      ? {
          identity: a.kyc.identity,
          references: a.kyc.references,
          background: a.kyc.background,
          documents: a.kyc.documents,
          status: a.kyc.status,
          notes: a.kyc.notes ?? "",
          verifiedBy: person(a.kyc.verifiedBy),
          verifiedAt: a.kyc.verifiedAt,
        }
      : null,
    interviews: (a.interviews ?? []).map((i) => ({
      id: i.id,
      scheduledAt: i.scheduledAt,
      mode: i.mode,
      location: i.location,
      status: i.status,
      score: i.score,
      recommendation: i.recommendation,
      notes: i.notes ?? "",
      interviewer: person(i.interviewer),
    })),
    events: (a.events ?? []).map((e) => ({
      id: e.id,
      type: e.type,
      fromStage: e.fromStage,
      toStage: e.toStage,
      fromLabel: e.fromStage ? LABEL[e.fromStage] ?? e.fromStage : "",
      toLabel: e.toStage ? LABEL[e.toStage] ?? e.toStage : "",
      note: e.note ?? "",
      createdAt: e.createdAt,
      actor: person(e.actor),
    })),
  };
}

/** Filtre de périmètre (responsable de service : sa branche uniquement). */
export async function scopeWhere(ctx) {
  const scope = await scopeOf(ctx, "recruitment.view");
  return scope ? { providerProfile: { domain: { in: scope } } } : {};
}

async function loadApplication(ctx, id = ctx.id()) {
  const a = await prisma.application.findFirst({ where: { id, ...(await scopeWhere(ctx)) }, include: INCLUDE });
  if (!a) throw notFound("Candidature introuvable.");
  return a;
}

/** Condition métier non remplie pour passer à l'étape suivante (message), ou "". */
function advanceBlocker(a, next) {
  if (next === "kyc" && !(a.interviews ?? []).some((i) => i.status === "done" && i.recommendation === "favorable")) {
    return "Un entretien réalisé avec un avis favorable est requis.";
  }
  if (next === "academy" && a.kyc?.status !== "passed") return "La vérification KYC doit être concluante.";
  if (next === "validation" && a.academyStatus !== "passed") return "La formation Saa Academy doit être validée.";
  if (next === "activation" && !a.providerProfile) return "Profil prestataire introuvable.";
  return "";
}

async function capabilities(ctx, a) {
  const next = a.stage === "rejected" ? null : STAGE_KEYS[STAGE_KEYS.indexOf(a.stage) + 1] ?? null;
  const any = async (perms) => {
    for (const p of perms) if (await can(ctx, p)) return true;
    return false;
  };
  return {
    next,
    nextLabel: next ? LABEL[next] : "",
    canAdvance: next ? await any(ENTER_PERMISSION[next]) : false,
    blocker: next ? advanceBlocker(a, next) : "",
    canManage: await can(ctx, "recruitment.manage"),
    canApprove: await can(ctx, "recruitment.approve"),
    canKyc: await can(ctx, "compliance.kyc"),
    canAcademy: await can(ctx, "academy.manage"),
    canReject: a.stage !== "rejected" && a.stage !== "available" && (await any(["recruitment.manage", "recruitment.approve"])),
    canReopen: a.stage === "rejected" && (await can(ctx, "recruitment.approve")),
  };
}

async function respond(ctx, id) {
  const fresh = await loadApplication(ctx, id);
  return { item: detail(fresh), can: await capabilities(ctx, fresh) };
}

const event = (applicationId, ctx, type, extra = {}) =>
  prisma.applicationEvent.create({ data: { applicationId, actorId: ctx.user.id, type, ...extra } });

async function sendActivationMail(user) {
  if (!mailConfigured() || !user?.email) return;
  const base = (process.env.PARTNER_URL || process.env.APP_URL || "https://www.saacare.com").replace(/\/$/, "");
  const link = `${base}/connexion`;
  try {
    await sendMail({
      to: user.email,
      subject: "Votre compte prestataire SaaCare est activé",
      text: `Bonjour ${user.fullName},\n\nVotre dossier est validé et votre compte prestataire SaaCare est activé.\nConnectez-vous avec l'adresse ${user.email} pour recevoir vos premières missions : ${link}\n\nNe partagez jamais votre mot de passe : l'équipe SaaCare ne vous le demandera jamais.\n\nL'équipe SaaCare`,
      html: `<div style="font-family:Arial,sans-serif;color:#13201b"><p>Bonjour ${escape(user.fullName)},</p><p>Votre dossier est validé et votre compte prestataire SaaCare est activé.</p><p><a href="${link}" style="display:inline-block;background:#01433d;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none">Me connecter</a></p><p style="color:#657574;font-size:13px">Connectez-vous avec l'adresse ${escape(user.email)}. Ne partagez jamais votre mot de passe : l'équipe SaaCare ne vous le demandera jamais.</p></div>`,
    });
  } catch (err) {
    console.warn(`[recrutement] e-mail d'activation : ${err?.message || err}`);
  }
}

/** Passage effectif à une étape (transaction + effets de bord). */
async function moveTo(ctx, a, toStage, note = "") {
  const now = new Date();
  const data = { stage: toStage, stageChangedAt: now };
  if (toStage === "activation") Object.assign(data, { approvedById: ctx.user.id, approvedAt: now, activatedAt: now });
  if (toStage === "available") data.availableAt = now;

  await prisma.$transaction(async (tx) => {
    await tx.application.update({ where: { id: a.id }, data });
    await tx.applicationEvent.create({
      data: { applicationId: a.id, actorId: ctx.user.id, type: "stage", fromStage: a.stage, toStage, note: note || null },
    });
    if (toStage === "activation" && a.providerProfileId) {
      await tx.providerProfile.update({ where: { id: a.providerProfileId }, data: { status: "approved" } });
    }
  });

  if (toStage === "activation" && a.providerProfile) {
    await ensureProviderIdentity({ ...a.providerProfile, status: "approved" });
    await notify(a.userId, {
      title: "Compte prestataire activé",
      body: "Bienvenue chez SaaCare ! Votre dossier est validé : connectez-vous pour recevoir vos premières missions.",
      type: "account",
      link: "/prestataire/dashboard",
    });
    await sendActivationMail(a.user);
  } else if (["screening", "interview", "kyc", "academy", "validation"].includes(toStage)) {
    await notify(a.userId, { title: "Votre candidature avance", body: `Étape en cours : ${LABEL[toStage]}.`, type: "account", link: "/prestataire/dashboard" });
  }
  await audit(ctx, "recruitment.stage", {
    entityType: "application",
    entityId: a.id,
    summary: `${a.user?.fullName ?? "Candidat"} : ${LABEL[a.stage] ?? a.stage} → ${LABEL[toStage]}`,
    meta: { from: a.stage, to: toStage },
  });
}

/** Activation → disponible dès la première connexion du prestataire activé. Ne lève jamais. */
export async function markProviderAvailableOnLogin(user) {
  try {
    if (user?.role !== "prestataire") return;
    const a = await prisma.application.findFirst({ where: { userId: user.id, stage: "activation" } });
    if (!a) return;
    const now = new Date();
    await prisma.$transaction([
      prisma.application.update({ where: { id: a.id }, data: { stage: "available", stageChangedAt: now, availableAt: now } }),
      prisma.applicationEvent.create({
        data: { applicationId: a.id, actorId: user.id, type: "stage", fromStage: "activation", toStage: "available", note: "Première connexion du prestataire" },
      }),
    ]);
  } catch (err) {
    console.warn(`[recrutement] disponibilité : ${err?.message || err}`);
  }
}

/** Garde la candidature alignée quand le statut est changé depuis la fiche prestataire. */
export async function syncApplicationWithProviderStatus(ctx, providerProfileId, status) {
  const a = await prisma.application.findUnique({ where: { providerProfileId } });
  if (!a) return;
  const now = new Date();
  let data = null;
  if (status === "approved" && !["activation", "available"].includes(a.stage)) {
    data = { stage: "activation", stageChangedAt: now, approvedById: ctx.user.id, approvedAt: now, activatedAt: now, rejectedAt: null, rejectedReason: null };
  } else if (status === "rejected" && a.stage !== "rejected") {
    data = { stage: "rejected", stageChangedAt: now, rejectedAt: now };
  } else if (status === "pending" && a.stage === "rejected") {
    data = { stage: "submitted", stageChangedAt: now, rejectedAt: null, rejectedReason: null };
  }
  if (!data) return;
  await prisma.$transaction([
    prisma.application.update({ where: { id: a.id }, data }),
    prisma.applicationEvent.create({
      data: { applicationId: a.id, actorId: ctx.user.id, type: "stage", fromStage: a.stage, toStage: data.stage, note: "Statut modifié depuis la fiche prestataire" },
    }),
  ]);
}

export function registerRecruitmentRoutes(r) {
  const VIEW = { perm: "recruitment.view" };
  const WRITE = { ...VIEW, limit: [60, 60, "recruitment-write"] };

  r.get(
    "/recrutement",
    async (ctx) => {
      const DAY = 86_400_000;
      const now = Date.now();
      const stage = ctx.query.get("stage") || "";
      const domain = ctx.query.get("domain") || "";
      const owner = ctx.query.get("owner") || "";
      const since = Number(ctx.query.get("since")) || 0;
      const stale = ctx.query.get("stale") === "1";
      const q = (ctx.query.get("q") || "").trim().slice(0, 100);
      const base = await scopeWhere(ctx);
      const ACTIVE = { notIn: ["available", "rejected"] };
      const staleBefore = new Date(now - STALE_DAYS * DAY);

      const where = { ...base, AND: [] };
      if (stage === "active") where.stage = ACTIVE;
      else if (stage && stage !== "all") where.stage = stage;
      if (domain) where.AND.push({ providerProfile: { domain } });
      if (owner === "none") where.ownerId = null;
      else if (owner === "me") where.ownerId = ctx.user.id;
      else if (Number(owner) > 0) where.ownerId = Number(owner);
      if (since > 0) where.createdAt = { gte: new Date(now - Math.min(since, 3650) * DAY) };
      if (stale) where.AND.push({ stage: ACTIVE, stageChangedAt: { lt: staleBefore } });
      if (q) {
        where.AND.push({
          OR: [
            { user: { fullName: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { user: { phone: { contains: q } } },
            { user: { commune: { contains: q, mode: "insensitive" } } },
            { providerProfile: { metier: { contains: q, mode: "insensitive" } } },
            { providerProfile: { reference: { contains: q, mode: "insensitive" } } },
          ],
        });
      }

      const [rows, grouped, newCount, staleCount, upcoming, activated] = await Promise.all([
        prisma.application.findMany({
          where,
          include: { user: true, owner: true, providerProfile: true },
          orderBy: [{ stageChangedAt: "desc" }, { id: "desc" }],
          take: 300,
        }),
        prisma.application.groupBy({ by: ["stage"], where: base, _count: { _all: true } }),
        prisma.application.count({ where: { ...base, createdAt: { gte: new Date(now - 30 * DAY) } } }),
        prisma.application.count({ where: { ...base, stage: ACTIVE, stageChangedAt: { lt: staleBefore } } }),
        prisma.interview.count({
          where: { status: "planned", scheduledAt: { gte: new Date(now), lt: new Date(now + 7 * DAY) }, application: base },
        }),
        prisma.application.findMany({
          where: { ...base, activatedAt: { not: null, gte: new Date(now - 180 * DAY) } },
          select: { createdAt: true, activatedAt: true },
        }),
      ]);

      // Indicateurs calculés sur tout le périmètre de l'agent (indépendants des filtres).
      const counts = Object.fromEntries(grouped.map((g) => [g.stage, g._count._all]));
      const hired = (counts.activation || 0) + (counts.available || 0);
      const decided = hired + (counts.rejected || 0);
      const delays = activated.filter((a) => a.createdAt).map((a) => (a.activatedAt - a.createdAt) / DAY);
      const kpis = {
        active: Object.entries(counts)
          .filter(([k]) => !["available", "rejected"].includes(k))
          .reduce((n, [, v]) => n + v, 0),
        new30: newCount,
        stale: staleCount,
        staleDays: STALE_DAYS,
        interviews7: upcoming,
        conversion: decided ? Math.round((hired / decided) * 100) : null,
        avgDaysToActivation: delays.length ? Math.round(delays.reduce((a, b) => a + b, 0) / delays.length) : null,
        available: counts.available || 0,
      };
      return { items: rows.map(listItem), counts, kpis, stages: STAGES };
    },
    VIEW,
  );

  r.get(
    "/recrutement/equipe",
    async () => ({
      items: await prisma.user.findMany({ where: { role: "admin" }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true, email: true } }),
    }),
    VIEW,
  );

  r.get("/recrutement/:id", async (ctx) => ({ ...(await respond(ctx, ctx.id())), stages: STAGES }), VIEW);

  /* Étapes ------------------------------------------------------------------- */

  r.post(
    "/recrutement/:id/avancer",
    async (ctx) => {
      const { note } = validate(z.object({ note: optStr(1000) }), await ctx.body());
      const a = await loadApplication(ctx);
      if (a.stage === "rejected") throw new HttpError(422, "Cette candidature n'a pas été retenue : rouvrez-la d'abord.");
      const next = STAGE_KEYS[STAGE_KEYS.indexOf(a.stage) + 1];
      if (!next) throw new HttpError(422, "Le prestataire est déjà disponible pour les missions.");
      await requirePermission(ctx, ...ENTER_PERMISSION[next]);
      const blocker = advanceBlocker(a, next);
      if (blocker) throw new HttpError(422, blocker);
      await moveTo(ctx, a, next, note);
      return respond(ctx, a.id);
    },
    WRITE,
  );

  r.post(
    "/recrutement/:id/refuser",
    async (ctx) => {
      await requirePermission(ctx, "recruitment.manage", "recruitment.approve");
      const { reason } = validate(
        z.object({ reason: z.string({ error: "Indiquez le motif." }).trim().min(3, "Indiquez le motif.").max(2000) }),
        await ctx.body(),
      );
      const a = await loadApplication(ctx);
      if (a.stage === "rejected") throw new HttpError(422, "Candidature déjà refusée.");
      if (a.stage === "available") throw new HttpError(422, "Le prestataire est déjà actif : suspendez-le depuis sa fiche.");
      const now = new Date();
      await prisma.$transaction(async (tx) => {
        await tx.application.update({ where: { id: a.id }, data: { stage: "rejected", stageChangedAt: now, rejectedAt: now, rejectedReason: reason } });
        await tx.applicationEvent.create({ data: { applicationId: a.id, actorId: ctx.user.id, type: "rejected", fromStage: a.stage, toStage: "rejected", note: reason } });
        if (a.providerProfileId) await tx.providerProfile.update({ where: { id: a.providerProfileId }, data: { status: "rejected" } });
      });
      await notify(a.userId, {
        title: "Candidature non retenue",
        body: "Votre candidature n’a pas été retenue. Contactez le support pour en savoir plus.",
        type: "account",
        link: "/prestataire/dashboard",
      });
      await audit(ctx, "recruitment.reject", { entityType: "application", entityId: a.id, summary: `${a.user?.fullName ?? "Candidat"} : candidature refusée (${LABEL[a.stage] ?? a.stage})` });
      return respond(ctx, a.id);
    },
    WRITE,
  );

  r.post(
    "/recrutement/:id/rouvrir",
    async (ctx) => {
      await requirePermission(ctx, "recruitment.approve");
      const a = await loadApplication(ctx);
      if (a.stage !== "rejected") throw new HttpError(422, "Seule une candidature refusée peut être rouverte.");
      const last = a.events.find((e) => e.type === "rejected")?.fromStage;
      const to = STAGE_KEYS.includes(last) && !["activation", "available"].includes(last) ? last : "screening";
      await prisma.$transaction(async (tx) => {
        await tx.application.update({ where: { id: a.id }, data: { stage: to, stageChangedAt: new Date(), rejectedAt: null, rejectedReason: null } });
        await tx.applicationEvent.create({ data: { applicationId: a.id, actorId: ctx.user.id, type: "reopened", fromStage: "rejected", toStage: to, note: "Candidature rouverte" } });
        if (a.providerProfileId) await tx.providerProfile.update({ where: { id: a.providerProfileId }, data: { status: "pending" } });
      });
      await audit(ctx, "recruitment.reopen", { entityType: "application", entityId: a.id, summary: `${a.user?.fullName ?? "Candidat"} : candidature rouverte (${LABEL[to]})` });
      return respond(ctx, a.id);
    },
    WRITE,
  );

  /* Présélection : responsable du dossier, note et commentaires --------------- */

  r.patch(
    "/recrutement/:id",
    async (ctx) => {
      await requirePermission(ctx, "recruitment.manage");
      const data = validate(
        z.object({
          ownerId: z.number().int().positive().nullable().optional(),
          screeningScore: z.number().int().min(0).max(100).nullable().optional(),
          screeningNotes: notes,
        }),
        await ctx.body(),
      );
      const a = await loadApplication(ctx);
      if (data.ownerId && !(await prisma.user.findFirst({ where: { id: data.ownerId, role: "admin" }, select: { id: true } }))) {
        throw new HttpError(422, "Responsable inconnu.");
      }
      await prisma.application.update({ where: { id: a.id }, data });
      if (data.ownerId !== undefined && data.ownerId !== a.ownerId) {
        await event(a.id, ctx, "owner", { note: data.ownerId ? "Responsable du dossier attribué" : "Responsable retiré" });
      }
      return respond(ctx, a.id);
    },
    WRITE,
  );

  /* Entretiens ---------------------------------------------------------------- */

  const interviewFields = {
    mode: z.enum(["sur_place", "telephone", "visio"], { error: "Mode invalide." }).optional(),
    location: optStr(255),
    interviewerId: z.number().int().positive().nullable().optional(),
    status: z.enum(["planned", "done", "cancelled", "no_show"], { error: "Statut invalide." }).optional(),
    score: z.number().int().min(0).max(100).nullable().optional(),
    recommendation: z.enum(["", "favorable", "reserve", "defavorable"], { error: "Avis invalide." }).optional(),
    notes: notes,
  };

  r.post(
    "/recrutement/:id/entretiens",
    async (ctx) => {
      await requirePermission(ctx, "recruitment.manage");
      const data = validate(z.object({ ...interviewFields, scheduledAt: z.coerce.date({ error: "Date d'entretien invalide." }) }), await ctx.body());
      const a = await loadApplication(ctx);
      const i = await prisma.interview.create({ data: { ...data, applicationId: a.id, interviewerId: data.interviewerId ?? ctx.user.id } });
      await event(a.id, ctx, "interview", { note: `Entretien planifié le ${kinshasa(i.scheduledAt)}` });
      await notify(a.userId, {
        title: "Entretien planifié",
        body: `Votre entretien SaaCare est prévu le ${kinshasa(i.scheduledAt)}${i.location ? ` · ${i.location}` : ""}.`,
        type: "account",
        link: "/prestataire/dashboard",
      });
      return [await respond(ctx, a.id), 201];
    },
    WRITE,
  );

  r.patch(
    "/recrutement/:id/entretiens/:interviewId",
    async (ctx) => {
      await requirePermission(ctx, "recruitment.manage");
      const data = validate(z.object({ ...interviewFields, scheduledAt: z.coerce.date({ error: "Date d'entretien invalide." }).optional() }), await ctx.body());
      const a = await loadApplication(ctx);
      const interview = a.interviews.find((i) => i.id === ctx.id("interviewId"));
      if (!interview) throw notFound("Entretien introuvable.");
      await prisma.interview.update({ where: { id: interview.id }, data });
      if (data.status && data.status !== interview.status) {
        const labels = { planned: "replanifié", done: "réalisé", cancelled: "annulé", no_show: "candidat absent" };
        const rec = data.recommendation ?? interview.recommendation;
        await event(a.id, ctx, "interview", { note: `Entretien ${labels[data.status]}${data.status === "done" && rec ? ` · avis ${rec}` : ""}` });
      }
      return respond(ctx, a.id);
    },
    WRITE,
  );

  /* KYC ----------------------------------------------------------------------- */

  const check = z.enum(["pending", "passed", "failed"], { error: "Valeur invalide." }).optional();
  r.put(
    "/recrutement/:id/kyc",
    async (ctx) => {
      await requirePermission(ctx, "compliance.kyc");
      const data = validate(z.object({ identity: check, references: check, background: check, documents: check, notes: notes }), await ctx.body());
      const a = await loadApplication(ctx);
      const prev = a.kyc ?? {};
      const pick = (k) => data[k] ?? prev[k] ?? "pending";
      const fields = {
        identity: pick("identity"),
        references: pick("references"),
        background: pick("background"),
        documents: pick("documents"),
        notes: data.notes !== undefined ? data.notes || null : prev.notes ?? null,
      };
      const values = [fields.identity, fields.references, fields.background, fields.documents];
      fields.status = values.includes("failed") ? "failed" : values.every((v) => v === "passed") ? "passed" : "pending";
      const stamp = fields.status !== "pending" ? { verifiedById: ctx.user.id, verifiedAt: new Date() } : {};
      await prisma.kycVerification.upsert({
        where: { applicationId: a.id },
        create: { applicationId: a.id, ...fields, ...stamp },
        update: { ...fields, ...stamp },
      });
      if (fields.status !== (prev.status ?? "pending")) {
        const label = { passed: "concluant", failed: "non concluant", pending: "en cours" }[fields.status];
        await event(a.id, ctx, "kyc", { note: `KYC ${label}` });
        await audit(ctx, "compliance.kyc", { entityType: "application", entityId: a.id, summary: `${a.user?.fullName ?? "Candidat"} : KYC ${label}` });
      }
      return respond(ctx, a.id);
    },
    WRITE,
  );

  /* Saa Academy --------------------------------------------------------------- */

  r.put(
    "/recrutement/:id/academy",
    async (ctx) => {
      await requirePermission(ctx, "academy.manage");
      const data = validate(
        z.object({
          academyStatus: z.enum(["", "enrolled", "in_progress", "passed", "failed"], { error: "Statut invalide." }).optional(),
          academyScore: z.number().int().min(0).max(100).nullable().optional(),
          academyNotes: notes,
        }),
        await ctx.body(),
      );
      const a = await loadApplication(ctx);
      const update = { ...data };
      if (data.academyStatus === "passed" && a.academyStatus !== "passed") update.academyCompletedAt = new Date();
      await prisma.application.update({ where: { id: a.id }, data: update });
      if (data.academyStatus !== undefined && data.academyStatus !== a.academyStatus) {
        const labels = { "": "non inscrit", enrolled: "inscrit", in_progress: "en formation", passed: "formation validée", failed: "formation non validée" };
        await event(a.id, ctx, "academy", { note: `Saa Academy : ${labels[data.academyStatus]}` });
      }
      return respond(ctx, a.id);
    },
    WRITE,
  );
}
