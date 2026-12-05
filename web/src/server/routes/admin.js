import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, bool, notFound, optDate, optInt, optStr, reqStr, validate } from "../http.js";
import { ensureProviderIdentity } from "../identity.js";
import { audit } from "../audit.js";
import { resolveDocument } from "../media.js";
import { requirePermission } from "../rbac.js";
import { syncApplicationWithProviderStatus } from "./recruitment.js";
import { notify } from "../notify.js";
import { createPayoutForCompletedOrder } from "../payouts.js";
import * as S from "../serializers.js";
import { registerNotificationRoutes } from "./client.js";
import { EDITABLE_SETTINGS, allSettings, commissionPercent, paymentInstructions, setSettings } from "../settings.js";
import { TRIP, activeTrip, isTrackable, lastTrip, serializeDestination, serializeTrip, trackingPayload } from "../tracking.js";
import { arr, formatCdf, monthKey, randomCode } from "../util.js";

const ORDER_STATUSES = ["nouvelle", "proposee", "confirmee", "programmee", "en_cours", "terminee", "annulee"];
const PROVIDER_WITH_USER = { include: { user: true } };

/* Tableau de bord ------------------------------------------------------------ */

function lastNDays(n) {
  const days = [];
  const today = new Date();
  for (let i = n - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

async function dashboardPayload() {
  const since30 = new Date(Date.now() - 30 * 86_400_000);
  const days = lastNDays(30);
  const [
    clients,
    providers,
    pending,
    approved,
    ordersTotal,
    ordersOpen,
    toAssign,
    offers,
    liveTrips,
    revenue,
    payoutsDue,
    payoutsPaid,
    reviewAgg,
    recentOrders,
    orders30,
    payments30,
    byStatus,
    byDomain,
    newLeads,
    pendingPayments,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "client" } }),
    prisma.user.count({ where: { role: "prestataire" } }),
    prisma.providerProfile.count({ where: { status: "pending" } }),
    prisma.providerProfile.count({ where: { status: "approved" } }),
    prisma.order.count(),
    prisma.order.count({ where: { status: { notIn: ["annulee", "terminee"] } } }),
    prisma.order.count({ where: { status: "nouvelle" } }),
    prisma.order.count({ where: { status: "proposee" } }),
    prisma.orderTrip.count({ where: { status: TRIP.EN_ROUTE } }),
    prisma.payment.aggregate({ where: { status: "paye" }, _sum: { amount: true } }),
    prisma.providerPayout.aggregate({ where: { status: "a_verser" }, _sum: { amount: true }, _count: true }),
    prisma.providerPayout.aggregate({ where: { status: "verse" }, _sum: { amount: true, commission: true } }),
    prisma.providerReview.aggregate({ where: { status: "published" }, _avg: { rating: true }, _count: true }),
    prisma.order.findMany({ include: { client: true, providerProfile: PROVIDER_WITH_USER }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 8 }),
    prisma.order.findMany({ where: { createdAt: { gte: since30 } }, select: { createdAt: true, status: true } }),
    prisma.payment.findMany({ where: { status: "paye", createdAt: { gte: since30 } }, select: { createdAt: true, amount: true } }),
    prisma.order.groupBy({ by: ["status"], _count: true }),
    prisma.order.groupBy({ by: ["domain"], _count: true }),
    prisma.serviceRequest.count({ where: { status: "nouvelle" } }),
    prisma.payment.count({ where: { status: "en_attente" } }),
  ]);

  const series = days.map((day) => ({
    day,
    orders: orders30.filter((o) => o.createdAt?.toISOString().slice(0, 10) === day).length,
    revenue: payments30.filter((p) => p.createdAt?.toISOString().slice(0, 10) === day).reduce((s, p) => s + p.amount, 0),
  }));

  return {
    stats: [
      { label: "Clients", value: clients },
      { label: "Prestataires", value: providers },
      { label: "En attente", value: pending },
      { label: "Approuvés", value: approved },
    ],
    kpis: {
      clients,
      providers,
      providersPending: pending,
      providersApproved: approved,
      ordersTotal,
      ordersOpen,
      ordersToAssign: toAssign,
      offersPending: offers,
      liveTrips,
      revenue: revenue._sum.amount ?? 0,
      payoutsDue: payoutsDue._sum.amount ?? 0,
      payoutsDueCount: payoutsDue._count,
      payoutsPaid: payoutsPaid._sum.amount ?? 0,
      commissionEarned: payoutsPaid._sum.commission ?? 0,
      averageRating: reviewAgg._count ? Math.round((reviewAgg._avg.rating ?? 0) * 10) / 10 : null,
      reviewsCount: reviewAgg._count,
      newLeads,
      pendingPayments,
    },
    series,
    ordersByStatus: Object.fromEntries(byStatus.map((g) => [g.status, g._count])),
    ordersByDomain: Object.fromEntries(byDomain.map((g) => [g.domain || "autre", g._count])),
    recentOrders: recentOrders.map(S.adminOrder),
  };
}

/* Commandes ------------------------------------------------------------------ */

async function preferredProviders(order) {
  const targets = (await prisma.clientFavorite.findMany({ where: { userId: order.clientId, type: "provider" } })).map((f) => f.target);
  const items = [];
  if (targets.length) {
    const rows = await prisma.providerProfile.findMany({ where: { status: "approved", reference: { in: targets } }, include: { user: true } });
    for (const ref of [...new Set(targets)]) {
      const p = rows.find((x) => x.reference === ref);
      if (p) items.push(S.assignableProvider(p, true));
    }
  }
  if (order.providerProfile && order.providerProfile.status === "approved" && !items.some((i) => i.id === order.providerProfile.id)) {
    items.unshift(S.assignableProvider(order.providerProfile, true));
  }
  // Prestataire choisi par le client à la commande : en tête de liste, signalé comme tel.
  if (order.requestedProviderId) {
    const chosen = await prisma.providerProfile.findFirst({ where: { id: order.requestedProviderId, status: "approved" }, include: { user: true } });
    if (chosen) {
      const rest = items.filter((i) => i.id !== chosen.id);
      return [{ ...S.assignableProvider(chosen, true), requested: true }, ...rest];
    }
  }
  return items;
}

async function suggestedProviders(order) {
  const where = { status: "approved" };
  if (order.domain) where.OR = [{ domain: order.domain }, { metier: { contains: order.metier || order.domain, mode: "insensitive" } }];
  const rows = await prisma.providerProfile.findMany({ where, include: { user: true }, orderBy: [{ rating: "desc" }, { createdAt: "desc" }], take: 40 });
  return rows.map((p) => S.assignableProvider(p, false));
}

async function detailedOrder(id) {
  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      client: true,
      providerProfile: PROVIDER_WITH_USER,
      payments: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
      payouts: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
      review: true,
    },
  });
  if (!order) throw notFound("Commande introuvable.");
  const trip = await activeTrip(order.id);
  return {
    ...S.adminOrder(order),
    assignable: !["annulee", "terminee"].includes(order.status),
    requestedProviderId: order.requestedProviderId ?? null,
    clientPreferredProviders: await preferredProviders(order),
    suggestedProviders: await suggestedProviders(order),
    isGeolocated: order.latitude !== null && order.longitude !== null,
    trip: trip ? { id: trip.id, status: trip.status, startedAt: trip.startedAt?.toISOString() ?? null, arrivedAt: trip.arrivedAt?.toISOString() ?? null } : null,
    payments: order.payments.map((p) => ({ id: p.id, reference: p.reference, amount: p.amount, method: p.method, status: p.status, createdAt: p.createdAt?.toISOString() ?? null })),
    paymentsTotal: order.payments.filter((p) => p.status === "paye").reduce((s, p) => s + p.amount, 0),
    payouts: order.payouts.map((p) => S.payout(p)),
    review: order.review ? S.review(order.review) : null,
  };
}

/* Versements ----------------------------------------------------------------- */

const PAYOUT_INCLUDE = { order: true, providerProfile: { include: { user: true } } };

export function registerAdminRoutes(r) {
  // Alertes de l'équipe (nouvelles commandes, offres refusées, candidatures…).
  registerNotificationRoutes(r);

  r.get("/dashboard", async (ctx) => ({
    ...(await dashboardPayload()),
    message: "Back-office SaaCare — supervision de la plateforme.",
    user: S.publicUser(ctx.user),
  }));

  /* Prestataires ------------------------------------------------------------- */

  r.get("/prestataires", async (ctx) => {
    const status = ctx.query.get("status");
    const rows = await prisma.providerProfile.findMany({
      where: status ? { status } : {},
      include: { user: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return { items: rows.map((p) => S.adminProvider(p)) };
  }, { perm: ["providers.view", "recruitment.view"] });

  r.get("/prestataires/pending", async () => {
    const rows = await prisma.providerProfile.findMany({ where: { status: "pending" }, include: { user: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    return { items: rows.map((p) => S.adminProvider(p)) };
  }, { perm: ["providers.view", "recruitment.view"] });

  r.get("/prestataires/:id", async (ctx) => {
    const p = await prisma.providerProfile.findUnique({ where: { id: ctx.id() }, include: { user: true } });
    if (!p) throw notFound("Prestataire introuvable.");
    const [orders, payouts, reviews] = await Promise.all([
      prisma.order.findMany({ where: { providerProfileId: p.id }, include: { client: true, providerProfile: PROVIDER_WITH_USER }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 }),
      prisma.providerPayout.findMany({ where: { providerProfileId: p.id }, include: { order: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 }),
      prisma.providerReview.findMany({ where: { providerProfileId: p.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 }),
    ]);
    const item = S.adminProvider(p, true);
    const docs = p.applicationDocuments && typeof p.applicationDocuments === "object" ? p.applicationDocuments : {};
    item.documents = Object.fromEntries(
      await Promise.all(S.DOC_KEYS.map(async (k) => [k, await resolveDocument(docs[k], k)])),
    );
    const application = await prisma.application.findUnique({ where: { providerProfileId: p.id }, select: { id: true, stage: true } });
    item.application = application;
    return {
      item,
      orders: orders.map(S.adminOrder),
      payouts: payouts.map((x) => S.payout(x)),
      reviews: reviews.map(S.review),
    };
  }, { perm: ["providers.view", "recruitment.view"] });

  /** Photo de profil publique (vitrine, app client et prestataire). Image JPEG/PNG/WebP, 600 Ko max. */
  r.put("/prestataires/:id/avatar", async (ctx) => {
    const data = validate(
      z.object({
        dataUrl: z
          .string({ error: "Choisissez une photo." })
          .max(820_000, "La photo est trop lourde (600 Ko maximum).")
          .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/, "Format accepté : JPEG, PNG ou WebP."),
      }),
      await ctx.body(),
    );
    const existing = await prisma.providerProfile.findUnique({ where: { id: ctx.id() }, include: { user: true } });
    if (!existing) throw notFound("Prestataire introuvable.");
    const p = await prisma.providerProfile.update({ where: { id: existing.id }, data: { avatar: data.dataUrl.replace(/\s/g, "") }, include: { user: true } });
    await audit(ctx, "provider.avatar", { entityType: "provider", entityId: p.id, summary: `${p.user?.fullName ?? "Prestataire"} : photo de profil modifiée` });
    return { item: S.adminProvider(p, true) };
  }, { perm: ["providers.manage", "recruitment.approve"] });

  r.delete("/prestataires/:id/avatar", async (ctx) => {
    const existing = await prisma.providerProfile.findUnique({ where: { id: ctx.id() } });
    if (!existing) throw notFound("Prestataire introuvable.");
    const p = await prisma.providerProfile.update({ where: { id: existing.id }, data: { avatar: null }, include: { user: true } });
    await audit(ctx, "provider.avatar", { entityType: "provider", entityId: p.id, summary: `${p.user?.fullName ?? "Prestataire"} : photo de profil retirée` });
    return { item: S.adminProvider(p, true) };
  }, { perm: ["providers.manage", "recruitment.approve"] });

  r.patch("/prestataires/:id/status", async (ctx) => {
    const data = validate(z.object({ status: z.enum(["approved", "rejected", "suspended", "pending", "banned"], { error: "Statut invalide." }) }), await ctx.body());
    // Valider = décision d'activation (recrutement) ; suspendre/bannir = gestion des prestataires.
    if (data.status === "approved") await requirePermission(ctx, "recruitment.approve");
    else await requirePermission(ctx, "providers.manage", "recruitment.approve");
    const existing = await prisma.providerProfile.findUnique({ where: { id: ctx.id() }, include: { user: true } });
    if (!existing) throw notFound("Prestataire introuvable.");
    let p = await prisma.providerProfile.update({ where: { id: existing.id }, data: { status: data.status }, include: { user: true } });
    if (data.status === "approved") p = { ...(await ensureProviderIdentity(p)), user: p.user };
    if (existing.status !== data.status) {
      const messages = {
        approved: ["Dossier validé", "Bienvenue chez SaaCare ! Votre profil est validé : vous pouvez recevoir des missions."],
        rejected: ["Dossier refusé", "Votre dossier n’a pas été retenu. Contactez le support pour en savoir plus."],
        suspended: ["Compte suspendu", "Votre compte prestataire est temporairement désactivé."],
        banned: ["Compte banni", "Votre compte prestataire a été banni."],
        pending: ["Dossier en revue", "Votre dossier est de nouveau en cours d’examen."],
      };
      const [title, body] = messages[data.status];
      await notify(p.userId, { title, body, type: "account", link: "/prestataire/dashboard" });
      await syncApplicationWithProviderStatus(ctx, existing.id, data.status);
      await audit(ctx, "provider.status", {
        entityType: "provider",
        entityId: existing.id,
        summary: `${existing.user?.fullName ?? "Prestataire"} : ${existing.status} → ${data.status}`,
        meta: { from: existing.status, to: data.status },
      });
    }
    return { item: S.adminProvider(p, true) };
  });

  /* Clients ------------------------------------------------------------------ */

  r.get("/clients", async () => {
    const rows = await prisma.user.findMany({
      where: { role: "client" },
      include: { _count: { select: { ordersAsClient: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return {
      items: rows.map((u) => ({
        id: u.id,
        fullName: u.fullName,
        email: u.email,
        phone: u.phone ?? "",
        commune: u.commune ?? "",
        address: u.address ?? "",
        ordersCount: u._count.ordersAsClient,
        createdAt: u.createdAt?.toISOString() ?? null,
      })),
    };
  });

  r.get("/clients/:id", async (ctx) => {
    const u = await prisma.user.findFirst({ where: { id: ctx.id(), role: "client" } });
    if (!u) throw notFound("Client introuvable.");
    const [orders, payments, reviews] = await Promise.all([
      prisma.order.findMany({ where: { clientId: u.id }, include: { client: true, providerProfile: PROVIDER_WITH_USER }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 }),
      prisma.payment.findMany({ where: { clientId: u.id }, include: { order: true, client: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 }),
      prisma.providerReview.findMany({ where: { clientId: u.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 20 }),
    ]);
    return {
      item: { id: u.id, fullName: u.fullName, email: u.email, phone: u.phone ?? "", commune: u.commune ?? "", address: u.address ?? "", createdAt: u.createdAt?.toISOString() ?? null },
      orders: orders.map(S.adminOrder),
      payments: payments.map(S.adminPayment),
      reviews: reviews.map(S.review),
    };
  });

  /* Commandes ---------------------------------------------------------------- */

  r.get("/commandes", async (ctx) => {
    const status = ctx.query.get("status");
    const rows = await prisma.order.findMany({
      where: status && ORDER_STATUSES.includes(status) ? { status } : {},
      include: { client: true, providerProfile: PROVIDER_WITH_USER },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return { items: rows.map(S.adminOrder) };
  });

  r.get("/commandes/:id", async (ctx) => ({ item: await detailedOrder(ctx.id()) }));

  /** Mise à jour d'une commande : montant, date, statut. */
  r.patch("/commandes/:id", async (ctx) => {
    const data = validate(
      z.object({
        amount: optInt(0, 999_999_999),
        providerAmount: optInt(0, 999_999_999),
        status: z.enum(ORDER_STATUSES, { error: "Statut invalide." }).optional(),
        desiredDate: optDate(),
        note: optStr(500),
      }),
      await ctx.body(),
    );
    const order = await prisma.order.findUnique({ where: { id: ctx.id() } });
    if (!order) throw notFound("Commande introuvable.");
    const patch = {};
    if (data.amount !== undefined) patch.amount = data.amount;
    if (data.providerAmount !== undefined) patch.providerAmount = data.providerAmount || null;
    if (data.desiredDate !== undefined) patch.desiredDate = new Date(`${data.desiredDate.slice(0, 10)}T00:00:00Z`);
    if (data.status && data.status !== order.status) {
      if (["confirmee", "programmee", "en_cours", "terminee"].includes(data.status) && !order.providerProfileId) {
        throw new HttpError(422, "Assignez d’abord un prestataire à cette commande.");
      }
      patch.status = data.status;
      if (data.status === "terminee") patch.completedAt = new Date();
    }
    const updated = await prisma.order.update({ where: { id: order.id }, data: patch });
    if (patch.status === "terminee") {
      if (updated.providerProfileId) {
        await prisma.providerProfile.update({ where: { id: updated.providerProfileId }, data: { missions: { increment: 1 } } });
      }
      await createPayoutForCompletedOrder(updated);
    } else if (updated.status === "terminee" && patch.providerAmount) {
      // Mission terminée sans montant, chiffrée après coup : le versement est créé maintenant.
      await createPayoutForCompletedOrder(updated);
    }
    if (patch.status === "annulee") {
      await prisma.orderTrip.updateMany({ where: { orderId: order.id, status: TRIP.EN_ROUTE }, data: { status: TRIP.ANNULE, endedAt: new Date() } });
    }
    if (patch.providerAmount && patch.providerAmount !== order.providerAmount && updated.providerProfileId) {
      const profile = await prisma.providerProfile.findUnique({ where: { id: updated.providerProfileId } });
      if (profile) {
        await notify(profile.userId, {
          title: "Montant de la mission",
          body: `Le montant convenu pour la mission ${order.reference} est fixé à ${formatCdf(patch.providerAmount)}.`,
          type: "mission",
          link: "/prestataire/missions",
        });
      }
    }
    if (patch.amount !== undefined && patch.amount !== order.amount) {
      await notify(order.clientId, {
        title: "Montant de votre commande",
        body: `Le montant de la commande ${order.reference} est fixé à ${formatCdf(patch.amount)}.`,
        type: "order",
        link: "/client/commandes",
      });
    }
    if (patch.status) {
      const labels = { confirmee: "confirmée", programmee: "programmée", en_cours: "en cours", terminee: "terminée", annulee: "annulée", nouvelle: "remise en attente", proposee: "proposée" };
      await notify(order.clientId, {
        title: `Commande ${labels[patch.status]}`,
        body: `Votre commande ${order.reference} est ${labels[patch.status]}.${data.note ? ` ${data.note}` : ""}`,
        type: patch.status === "terminee" ? "review_request" : "order",
        link: "/client/commandes",
      });
    }
    return { item: await detailedOrder(order.id), message: "Commande mise à jour." };
  });

  r.post("/commandes/:id/assign", async (ctx) => {
    const data = validate(
      z.object({
        providerProfileId: z.coerce.number({ error: "Choisissez un prestataire." }).int().min(1),
        note: optStr(500),
        amount: optInt(0, 999_999_999),
        providerAmount: optInt(0, 999_999_999),
      }),
      await ctx.body(),
    );
    const profile = await prisma.providerProfile.findFirst({ where: { id: data.providerProfileId, status: "approved" }, include: { user: true } });
    if (!profile) throw new HttpError(422, "Prestataire introuvable ou non approuvé.");
    const order = await prisma.order.findUnique({ where: { id: ctx.id() } });
    if (!order) throw notFound("Commande introuvable.");
    if (["annulee", "terminee"].includes(order.status)) throw new HttpError(422, "Cette commande est clôturée et ne peut plus être assignée.");
    if (["confirmee", "programmee", "en_cours"].includes(order.status) && order.providerProfileId === profile.id) {
      throw new HttpError(422, "Cette course est déjà confirmée pour ce prestataire.");
    }
    // Mise à jour conditionnelle : évite d'écraser une commande clôturée entre-temps.
    const { count } = await prisma.order.updateMany({
      where: { id: order.id, status: { notIn: ["annulee", "terminee"] } },
      data: {
        providerProfileId: profile.id,
        status: "proposee",
        ...(data.amount !== undefined ? { amount: data.amount } : {}),
        ...(data.providerAmount !== undefined ? { providerAmount: data.providerAmount || null } : {}),
      },
    });
    if (!count) throw new HttpError(422, "Cette commande est clôturée et ne peut plus être assignée.");

    const providerName = profile.user?.fullName || profile.metier || "prestataire";
    await notify(order.clientId, {
      title: "Prestataire contacté",
      body: `Nous avons proposé la mission ${order.reference} à ${providerName}. En attente de sa réponse.`,
      type: "order",
      link: "/client/commandes",
    });
    if (data.note) {
      await prisma.message.create({ data: { userId: order.clientId, thread: "support", body: `SaaCare — proposition ${order.reference} : ${data.note}`, fromStaff: true } });
    }
    await notify(profile.userId, {
      title: "Nouvelle course proposée",
      body: `La course ${order.reference} (${order.metier || order.domain}) vous est proposée. Acceptez ou refusez.`,
      type: "mission_offer",
      link: "/prestataire/missions",
    });
    return { item: await detailedOrder(order.id), message: "Proposition envoyée au prestataire." };
  });

  /* Paiements clients -------------------------------------------------------- */

  r.get("/paiements", async () => {
    const rows = await prisma.payment.findMany({ include: { client: true, order: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    return { items: rows.map(S.adminPayment) };
  });

  r.post("/paiements", async (ctx) => {
    const data = validate(
      z.object({
        clientId: optInt(1),
        orderId: optInt(1),
        amount: z.coerce.number({ error: "Indiquez un montant." }).int().min(1, "Indiquez un montant."),
        method: z.enum(["mobile_money", "cash", "bank", "carte", "virement"], { error: "Moyen de paiement invalide." }),
        status: z.enum(["en_attente", "paye", "echoue", "rembourse"]).optional(),
        note: optStr(255),
      }),
      await ctx.body(),
    );
    if (!data.clientId && !data.orderId) throw new HttpError(422, "Sélectionnez un client ou une commande.");
    const order = data.orderId ? await prisma.order.findUnique({ where: { id: data.orderId } }) : null;
    if (data.orderId && !order) throw notFound("Commande introuvable.");
    const clientId = data.clientId ?? order?.clientId;
    const client = await prisma.user.findFirst({ where: { id: clientId, role: "client" } });
    if (!client) throw new HttpError(422, "Client introuvable.");
    if (order && order.clientId !== client.id) throw new HttpError(422, "Cette commande n’appartient pas au client sélectionné.");
    const status = data.status ?? "en_attente";
    const payment = await prisma.payment.create({
      data: {
        reference: `PAY-${randomCode(8)}`,
        clientId: client.id,
        orderId: order?.id ?? null,
        amount: data.amount,
        method: data.method,
        status,
        note: data.note ?? "",
      },
      include: { client: true, order: true },
    });
    await notify(client.id, {
      title: status === "paye" ? "Paiement confirmé" : "Paiement enregistré",
      body: status === "paye"
        ? `Votre paiement ${payment.reference} de ${formatCdf(payment.amount)} a été confirmé.`
        : `Paiement ${payment.reference} enregistré — en attente de confirmation.`,
      type: "payment",
      link: "/client/paiements",
    });
    return [{ item: S.adminPayment(payment), paymentInstructions: await paymentInstructions() }, 201];
  });

  r.patch("/paiements/:id", async (ctx) => {
    const data = validate(z.object({ status: z.enum(["en_attente", "paye", "echoue", "rembourse"], { error: "Statut invalide." }), note: optStr(255) }), await ctx.body());
    const payment = await prisma.payment.findUnique({ where: { id: ctx.id() } });
    if (!payment) throw notFound("Paiement introuvable.");
    const updated = await prisma.payment.update({
      where: { id: payment.id },
      data: { status: data.status, ...(data.note !== undefined ? { note: data.note } : {}) },
      include: { client: true, order: true },
    });
    if (payment.status !== data.status) {
      const labels = { paye: "confirmé", echoue: "refusé", rembourse: "remboursé", en_attente: "en attente" };
      await notify(payment.clientId, {
        title: `Paiement ${labels[data.status]}`,
        body: `Votre paiement ${payment.reference} de ${formatCdf(payment.amount)} est ${labels[data.status]}.`,
        type: "payment",
        link: "/client/paiements",
      });
    }
    return { item: S.adminPayment(updated) };
  });

  /* Versements prestataires --------------------------------------------------- */

  r.get("/versements", async (ctx) => {
    const status = ctx.query.get("status");
    const [rows, due, paid, rate] = await Promise.all([
      prisma.providerPayout.findMany({
        where: ["a_verser", "verse", "annule"].includes(status) ? { status } : {},
        include: PAYOUT_INCLUDE,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 500,
      }),
      prisma.providerPayout.aggregate({ where: { status: "a_verser" }, _sum: { amount: true }, _count: true }),
      prisma.providerPayout.aggregate({ where: { status: "verse" }, _sum: { amount: true, commission: true }, _count: true }),
      commissionPercent(),
    ]);
    return {
      items: rows.map((p) => S.payout(p, { withProvider: true })),
      summary: {
        dueAmount: due._sum.amount ?? 0,
        dueCount: due._count,
        paidAmount: paid._sum.amount ?? 0,
        paidCount: paid._count,
        commissionEarned: paid._sum.commission ?? 0,
        commissionPercent: rate,
      },
    };
  });

  r.post("/versements", async (ctx) => {
    const data = validate(
      z.object({
        providerProfileId: z.coerce.number({ error: "Choisissez un prestataire." }).int().min(1),
        orderId: optInt(1),
        amount: z.coerce.number({ error: "Indiquez un montant." }).int().min(1, "Indiquez un montant."),
        commission: optInt(0, 999_999_999),
        method: z.enum(["mobile_money", "cash", "bank"]).optional(),
        note: optStr(500),
      }),
      await ctx.body(),
    );
    const profile = await prisma.providerProfile.findUnique({ where: { id: data.providerProfileId } });
    if (!profile) throw notFound("Prestataire introuvable.");
    if (data.orderId) {
      const order = await prisma.order.findFirst({ where: { id: data.orderId, providerProfileId: profile.id } });
      if (!order) throw new HttpError(422, "Cette commande n’appartient pas à ce prestataire.");
    }
    const commission = data.commission ?? 0;
    const created = await prisma.providerPayout.create({
      data: {
        reference: `VRS-${randomCode(8)}`,
        providerProfileId: profile.id,
        orderId: data.orderId ?? null,
        grossAmount: data.amount + commission,
        commission,
        amount: data.amount,
        method: data.method ?? profile.payoutMethod ?? "mobile_money",
        status: "a_verser",
        note: data.note ?? "",
        createdBy: ctx.user.id,
      },
      include: PAYOUT_INCLUDE,
    });
    await notify(profile.userId, {
      title: "Versement programmé",
      body: `${formatCdf(created.amount)} vous seront versés par SaaCare (${created.reference}).`,
      type: "payout",
      link: "/prestataire/gains",
    });
    return [{ item: S.payout(created, { withProvider: true }) }, 201];
  });

  r.patch("/versements/:id", async (ctx) => {
    const data = validate(
      z.object({
        status: z.enum(["a_verser", "verse", "annule"], { error: "Statut invalide." }),
        method: z.enum(["mobile_money", "cash", "bank"]).optional(),
        transactionRef: optStr(120),
        note: optStr(500),
      }),
      await ctx.body(),
    );
    const payout = await prisma.providerPayout.findUnique({ where: { id: ctx.id() }, include: PAYOUT_INCLUDE });
    if (!payout) throw notFound("Versement introuvable.");
    const updated = await prisma.providerPayout.update({
      where: { id: payout.id },
      data: {
        status: data.status,
        ...(data.method ? { method: data.method } : {}),
        ...(data.transactionRef !== undefined ? { transactionRef: data.transactionRef } : {}),
        ...(data.note !== undefined ? { note: data.note } : {}),
        paidAt: data.status === "verse" ? payout.paidAt ?? new Date() : null,
      },
      include: PAYOUT_INCLUDE,
    });
    if (payout.status !== data.status && data.status === "verse") {
      await notify(payout.providerProfile.userId, {
        title: "Paiement reçu",
        body: `SaaCare vous a versé ${formatCdf(updated.amount)}${updated.order ? ` pour la mission ${updated.order.reference}` : ""} (${updated.reference}${data.transactionRef ? ` · réf. ${data.transactionRef}` : ""}).`,
        type: "payout",
        link: "/prestataire/gains",
      });
    }
    if (payout.status !== data.status && data.status === "annule") {
      await notify(payout.providerProfile.userId, {
        title: "Versement annulé",
        body: `Le versement ${updated.reference} a été annulé. Contactez le support pour plus d’informations.`,
        type: "payout",
        link: "/prestataire/gains",
      });
    }
    return { item: S.payout(updated, { withProvider: true }) };
  });

  /* Avis (modération) ---------------------------------------------------------- */

  r.get("/avis", async () => {
    const rows = await prisma.providerReview.findMany({
      include: { providerProfile: { include: { user: true } }, order: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 500,
    });
    return {
      items: rows.map((rv) => ({
        ...S.review(rv),
        orderReference: rv.order?.reference ?? null,
        provider: { id: rv.providerProfileId, fullName: rv.providerProfile?.user?.fullName ?? null, reference: rv.providerProfile?.reference ?? null },
      })),
    };
  });

  r.patch("/avis/:id", async (ctx) => {
    const data = validate(z.object({ status: z.enum(["published", "hidden"], { error: "Statut invalide." }) }), await ctx.body());
    const rv = await prisma.providerReview.findUnique({ where: { id: ctx.id() } });
    if (!rv) throw notFound("Avis introuvable.");
    await prisma.$transaction(async (tx) => {
      await tx.providerReview.update({ where: { id: rv.id }, data: { status: data.status } });
      const stats = await tx.providerReview.aggregate({ where: { providerProfileId: rv.providerProfileId, status: "published" }, _count: true, _avg: { rating: true } });
      await tx.providerProfile.update({ where: { id: rv.providerProfileId }, data: { reviews: stats._count, rating: Math.round((stats._avg.rating ?? 0) * 10) / 10 } });
    });
    return { ok: true };
  });

  /* Rapports ------------------------------------------------------------------- */

  r.get("/rapports", async () => {
    const [clients, providers, pending, approved, orders, ordersOpen, payments, revenue, liveTrips, ordersByStatus, paymentsByStatus, recent] = await Promise.all([
      prisma.user.count({ where: { role: "client" } }),
      prisma.providerProfile.count(),
      prisma.providerProfile.count({ where: { status: "pending" } }),
      prisma.providerProfile.count({ where: { status: "approved" } }),
      prisma.order.count(),
      prisma.order.count({ where: { status: { notIn: ["annulee", "terminee"] } } }),
      prisma.payment.count(),
      prisma.payment.aggregate({ where: { status: "paye" }, _sum: { amount: true } }),
      prisma.orderTrip.count({ where: { status: TRIP.EN_ROUTE } }),
      prisma.order.groupBy({ by: ["status"], _count: true }),
      prisma.payment.groupBy({ by: ["status"], _count: true }),
      prisma.order.findMany({ include: { client: true, providerProfile: PROVIDER_WITH_USER }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 8 }),
    ]);
    return {
      stats: [
        { label: "Clients", value: clients },
        { label: "Prestataires", value: providers },
        { label: "En attente", value: pending },
        { label: "Approuvés", value: approved },
        { label: "Commandes", value: orders },
        { label: "Commandes ouvertes", value: ordersOpen },
        { label: "Paiements", value: payments },
        { label: "CA encaissé (CDF)", value: revenue._sum.amount ?? 0 },
        { label: "Trajets en direct", value: liveTrips },
      ],
      ordersByStatus: Object.fromEntries(ordersByStatus.map((g) => [g.status, g._count])),
      paymentsByStatus: Object.fromEntries(paymentsByStatus.map((g) => [g.status, g._count])),
      recentOrders: recent.map(S.adminOrder),
    };
  });

  /* Missions (suivi GPS) ------------------------------------------------------- */

  r.get("/missions/actives", async () => {
    const trips = await prisma.orderTrip.findMany({
      where: { status: TRIP.EN_ROUTE },
      include: { order: { include: { client: true } }, providerProfile: { include: { user: true } } },
      orderBy: { startedAt: "desc" },
    });
    return {
      items: trips
        .filter((t) => t.order)
        .map((t) => ({
          orderId: t.order.id,
          reference: t.order.reference,
          orderStatus: t.order.status,
          domain: t.order.domain,
          metier: t.order.metier || t.providerProfile?.metier,
          commune: t.order.commune,
          client: { id: t.order.client?.id ?? null, fullName: t.order.client?.fullName ?? null, phone: t.order.client?.phone ?? null },
          provider: { id: t.providerProfileId, fullName: t.providerProfile?.user?.fullName ?? null, phone: t.providerProfile?.user?.phone ?? null },
          trip: serializeTrip(t),
          destination: serializeDestination(t.order),
        })),
      serverTime: new Date().toISOString(),
    };
  });

  r.get("/missions/:id", async (ctx) => {
    const order = await prisma.order.findUnique({
      where: { id: ctx.id() },
      include: { client: true, providerProfile: PROVIDER_WITH_USER, payments: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] } },
    });
    if (!order) throw notFound("Mission introuvable.");
    const trip = (await activeTrip(order.id)) ?? (await lastTrip(order.id));
    const tracking = await trackingPayload(order, trip, true);
    const p = order.providerProfile;
    const notes = await prisma.missionNote.findMany({ where: { orderId: order.id }, include: { author: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    return {
      item: {
        ...tracking,
        client: {
          id: order.client?.id ?? null,
          fullName: order.client?.fullName ?? null,
          email: order.client?.email ?? null,
          phone: order.client?.phone ?? null,
          commune: order.client?.commune ?? null,
          address: order.client?.address ?? null,
        },
        provider: p
          ? {
              id: p.id,
              fullName: p.user?.fullName ?? null,
              email: p.user?.email ?? null,
              phone: p.user?.phone ?? null,
              metier: p.metier,
              domain: p.domain,
              rating: Number(p.rating ?? 0),
              reviewsCount: p.reviews,
              level: p.level,
              reference: p.reference,
            }
          : tracking.provider,
        need: order.need,
        frequency: order.frequency,
        desiredDate: order.desiredDate?.toISOString().slice(0, 10) ?? null,
        amount: order.amount ?? 0,
        createdAt: order.createdAt?.toISOString() ?? null,
        reviews: arr(p?.reviewsList),
        notes: notes.map(S.missionNote),
        payments: order.payments.map((x) => ({ id: x.id, reference: x.reference, amount: x.amount, method: x.method, status: x.status, createdAt: x.createdAt?.toISOString() ?? null })),
        trackingAllowed: isTrackable(order),
      },
    };
  });

  r.post("/missions/:id/notes", async (ctx) => {
    const order = await prisma.order.findUnique({ where: { id: ctx.id() }, select: { id: true } });
    if (!order) throw notFound("Mission introuvable.");
    const data = validate(
      z.object({
        type: z.enum(["observation", "signalement"], { error: "Type de note invalide." }),
        severity: z.enum(["info", "warning", "critical"]).optional(),
        body: reqStr(5000, "La note est vide."),
      }),
      await ctx.body(),
    );
    const note = await prisma.missionNote.create({
      data: { orderId: order.id, createdBy: ctx.user.id, type: data.type, severity: data.severity ?? (data.type === "signalement" ? "warning" : "info"), body: data.body },
      include: { author: true },
    });
    return [{ item: S.missionNote(note) }, 201];
  });

  /* Rendez-vous ---------------------------------------------------------------- */

  r.get("/rendez-vous", async (ctx) => {
    const from = ctx.query.get("from");
    const to = ctx.query.get("to");
    const where = {};
    if (from && !Number.isNaN(Date.parse(from))) where.startsAt = { ...(where.startsAt || {}), gte: new Date(`${from.slice(0, 10)}T00:00:00Z`) };
    if (to && !Number.isNaN(Date.parse(to))) where.startsAt = { ...(where.startsAt || {}), lte: new Date(`${to.slice(0, 10)}T23:59:59Z`) };
    const rows = await prisma.appointment.findMany({ where, include: { creator: true }, orderBy: { startsAt: "asc" }, take: 500 });
    return { items: rows.map(S.appointment) };
  });

  r.post("/rendez-vous", async (ctx) => {
    const data = validate(
      z.object({
        title: reqStr(255, "Le titre est obligatoire."),
        notes: optStr(5000),
        location: optStr(255),
        startsAt: z.string({ error: "La date de début est obligatoire." }).refine((v) => !Number.isNaN(Date.parse(v)), "Date de début invalide."),
        endsAt: optDate("Date de fin invalide."),
        attendeeName: optStr(255),
        attendeeEmail: z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().email("E-mail invalide.").max(255).optional()),
        reminderEnabled: bool().optional(),
        remindMinutesBefore: optInt(0, 10080),
      }).refine((d) => !d.endsAt || new Date(d.endsAt) > new Date(d.startsAt), { path: ["endsAt"], message: "La fin doit être après le début." }),
      await ctx.body(),
    );
    const startsAt = new Date(data.startsAt);
    const reminderEnabled = data.reminderEnabled ?? true;
    const remind = data.remindMinutesBefore ?? 60;
    const row = await prisma.appointment.create({
      data: {
        createdBy: ctx.user.id,
        title: data.title,
        notes: data.notes ?? null,
        location: data.location ?? "",
        startsAt,
        endsAt: data.endsAt ? new Date(data.endsAt) : null,
        attendeeName: data.attendeeName ?? "",
        attendeeEmail: data.attendeeEmail ?? "",
        reminderEnabled,
        remindMinutesBefore: remind,
        remindAt: reminderEnabled ? new Date(startsAt.getTime() - remind * 60_000) : null,
      },
      include: { creator: true },
    });
    return [{ item: S.appointment(row) }, 201];
  });

  r.delete("/rendez-vous/:id", async (ctx) => {
    await prisma.appointment.delete({ where: { id: ctx.id() } });
    return { ok: true };
  });

  /* Demandes web et devis ------------------------------------------------------- */

  const leadStatus = z.object({ status: z.enum(["nouvelle", "en_cours", "traitee", "annulee"], { error: "Statut invalide." }) });

  r.get("/leads/demandes", async () => ({
    items: (await prisma.serviceRequest.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] })).map(S.serviceRequest),
  }));
  r.patch("/leads/demandes/:id", async (ctx) => {
    const data = validate(leadStatus, await ctx.body());
    return { item: S.serviceRequest(await prisma.serviceRequest.update({ where: { id: ctx.id() }, data: { status: data.status } })) };
  });
  r.get("/leads/devis", async () => ({
    items: (await prisma.quoteRequest.findMany({ orderBy: [{ createdAt: "desc" }, { id: "desc" }] })).map(S.quoteRequest),
  }));
  r.patch("/leads/devis/:id", async (ctx) => {
    const data = validate(leadStatus, await ctx.body());
    return { item: S.quoteRequest(await prisma.quoteRequest.update({ where: { id: ctx.id() }, data: { status: data.status } })) };
  });

  /* Paramètres plateforme ------------------------------------------------------- */

  r.get("/parametres-plateforme", async () => ({ settings: await allSettings() }));

  r.put("/parametres-plateforme", async (ctx) => {
    const data = validate(z.object({ settings: z.record(z.string(), z.union([z.string().max(2000), z.number(), z.null()])) }), await ctx.body());
    const pairs = {};
    for (const [key, value] of Object.entries(data.settings)) {
      if (!EDITABLE_SETTINGS.includes(key)) continue;
      if (key === "currency" && !["CDF", "USD"].includes(String(value))) throw new HttpError(422, "Devise invalide : CDF ou USD.");
      if (key === "usd_rate") {
        const r = Number(value);
        if (!Number.isFinite(r) || r <= 0 || r > 100000) throw new HttpError(422, "Le taux de change doit être un nombre positif (CDF pour 1 $).");
      }
      if (key === "commission_percent") {
        const n = Number(value);
        if (!Number.isFinite(n) || n < 0 || n > 90) throw new HttpError(422, "La commission doit être comprise entre 0 et 90 %.");
      }
      pairs[key] = value === null ? null : String(value);
    }
    if (Object.keys(pairs).length) await setSettings(pairs);
    return { settings: await allSettings(), ok: true };
  });
}
