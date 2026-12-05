import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, forbidden, notFound, optDate, optNum, optStr, validate } from "../http.js";
import { notify } from "../notify.js";
import { resolveDocument } from "../media.js";
import { createPayoutForCompletedOrder } from "../payouts.js";
import * as S from "../serializers.js";
import {
  TRACKING,
  TRIP,
  activeTrip,
  distanceMeters,
  isTrackable,
  lastTrip,
  refreshRoute,
  trackingPayload,
} from "../tracking.js";
import { dateOnly, formatCdf, num, startOfMonthUtc } from "../util.js";
import { registerNotificationRoutes } from "./client.js";

const STATUS_MESSAGES = {
  approved: "Votre dossier est validé. Les missions arriveront ici.",
  pending: "Votre dossier est en cours de validation par SaaCare.",
  rejected: "Votre dossier a été refusé. Contactez le support pour plus d’informations.",
  suspended: "Votre compte prestataire est désactivé.",
  banned: "Votre compte prestataire a été banni.",
};

const ORDER_WITH = { client: true, providerProfile: { include: { user: true } } };

/** Profil du compte connecté (404 s'il n'existe pas). */
function profileOf(ctx) {
  const p = ctx.user.providerProfile;
  if (!p) throw notFound("Profil prestataire introuvable.");
  return p;
}

/** Profil approuvé obligatoire pour les missions. */
function approvedProfile(ctx) {
  const p = ctx.user.providerProfile;
  if (!p) throw forbidden("Aucun profil prestataire rattaché à ce compte.");
  if (p.status !== "approved") throw forbidden("Votre profil prestataire n’est pas encore validé.");
  return p;
}

async function providerOrder(ctx) {
  const profile = approvedProfile(ctx);
  const order = await prisma.order.findFirst({ where: { id: ctx.id(), providerProfileId: profile.id }, include: ORDER_WITH });
  if (!order) throw notFound("Mission introuvable.");
  return order;
}

async function serializeMission(order, trip) {
  return {
    ...(await trackingPayload(order, trip, trip !== null)),
    client: { fullName: order.client?.fullName ?? null, phone: order.client?.phone ?? null, commune: order.client?.commune ?? null },
    address: order.address ?? "",
    need: order.need,
    desiredDate: dateOnly(order.desiredDate),
    frequency: order.frequency,
    // Montant convenu avec le prestataire : jamais le prix facturé au client.
    amount: order.providerAmount ?? 0,
    trackingAllowed: isTrackable(order),
    needsResponse: order.status === "proposee",
    canComplete: ["confirmee", "programmee", "en_cours"].includes(order.status),
    completedAt: order.completedAt?.toISOString() ?? null,
    createdAt: order.createdAt?.toISOString() ?? null,
  };
}

async function payoutSummary(profileId) {
  const monthStart = startOfMonthUtc();
  const [pending, paidMonth, paidTotal, completed] = await Promise.all([
    prisma.providerPayout.aggregate({ where: { providerProfileId: profileId, status: "a_verser" }, _sum: { amount: true }, _count: true }),
    prisma.providerPayout.aggregate({ where: { providerProfileId: profileId, status: "verse", paidAt: { gte: monthStart } }, _sum: { amount: true } }),
    prisma.providerPayout.aggregate({ where: { providerProfileId: profileId, status: "verse" }, _sum: { amount: true }, _count: true }),
    prisma.order.count({ where: { providerProfileId: profileId, status: "terminee" } }),
  ]);
  const month = paidMonth._sum.amount ?? 0;
  const total = paidTotal._sum.amount ?? 0;
  const pendingAmount = pending._sum.amount ?? 0;
  return {
    month,
    total,
    pending: pendingAmount,
    pendingCount: pending._count,
    paidCount: paidTotal._count,
    completedMissions: completed,
    monthFormatted: formatCdf(month),
    totalFormatted: formatCdf(total),
    pendingFormatted: formatCdf(pendingAmount),
  };
}

export function registerPrestataireRoutes(r) {
  r.get("/dashboard", async (ctx) => {
    const profile = ctx.user.providerProfile;
    const status = profile?.status ?? "pending";
    let missions = 0;
    let offers = 0;
    let reviewCount = 0;
    let reviewAvg = null;
    let activeTripRow = null;
    let summary = null;
    if (profile) {
      const reviewWhere = { providerProfileId: profile.id, status: "published" };
      const [m, o, rc, ra, t, s] = await Promise.all([
        prisma.order.count({ where: { providerProfileId: profile.id, status: { notIn: ["annulee", "terminee"] } } }),
        prisma.order.count({ where: { providerProfileId: profile.id, status: "proposee" } }),
        prisma.providerReview.count({ where: reviewWhere }),
        prisma.providerReview.aggregate({ where: reviewWhere, _avg: { rating: true } }),
        prisma.orderTrip.findFirst({ where: { providerProfileId: profile.id, status: TRIP.EN_ROUTE }, orderBy: { id: "desc" } }),
        payoutSummary(profile.id),
      ]);
      missions = m;
      offers = o;
      reviewCount = rc;
      reviewAvg = rc ? Math.round((ra._avg.rating ?? 0) * 10) / 10 : null;
      activeTripRow = t;
      summary = s;
    }
    return {
      stats: [
        { label: "Missions", value: missions },
        { label: "Gains du mois", value: formatCdf(summary?.month ?? 0) },
        { label: "Avis", value: reviewCount ? `${reviewAvg} ★ (${reviewCount})` : "0" },
      ],
      summary: {
        activeMissions: missions,
        pendingOffers: offers,
        rating: reviewAvg,
        reviews: reviewCount,
        payouts: summary,
      },
      activeTripOrderId: activeTripRow?.orderId ?? null,
      providerStatus: status,
      message: STATUS_MESSAGES[status] ?? "Statut inconnu.",
      user: S.publicUser(ctx.user),
    };
  });

  r.get("/profil", async (ctx) => ({ user: S.publicUser(ctx.user), profile: S.ownProviderProfile(ctx.user.providerProfile) }));

  r.patch("/profil", async (ctx) => {
    const data = validate(
      z.object({
        domain: optStr(120),
        metier: optStr(120),
        bio: optStr(2000),
        zones: z.array(z.string().max(120)).max(30).optional().nullable(),
        payoutMethod: z.enum(["mobile_money", "bank", "cash"]).optional(),
        payoutAccount: optStr(120),
      }),
      await ctx.body(),
    );
    let profile = ctx.user.providerProfile;
    if (!profile) profile = await prisma.providerProfile.create({ data: { userId: ctx.user.id, status: "pending" } });
    const updated = await prisma.providerProfile.update({
      where: { id: profile.id },
      data: {
        domain: data.domain ?? profile.domain,
        metier: data.metier ?? profile.metier,
        bio: data.bio ?? profile.bio,
        zones: data.zones ?? profile.zones ?? [],
        ...(data.payoutMethod ? { payoutMethod: data.payoutMethod } : {}),
        ...(data.payoutAccount !== undefined ? { payoutAccount: data.payoutAccount } : {}),
      },
    });
    const user = { ...ctx.user, providerProfile: updated };
    return { user: S.publicUser(user), profile: S.ownProviderProfile(updated) };
  });

  /* Disponibilités --------------------------------------------------------- */

  const listSlots = async (profileId) =>
    (await prisma.providerAvailabilitySlot.findMany({ where: { providerProfileId: profileId }, orderBy: [{ weekday: "asc" }, { startTime: "asc" }] }))
      .map((s) => ({ id: s.id, weekday: s.weekday, startTime: s.startTime, endTime: s.endTime, isAvailable: s.isAvailable }));

  r.get("/disponibilite", async (ctx) => ({ items: await listSlots(profileOf(ctx).id) }));

  r.put("/disponibilite", async (ctx) => {
    const profile = profileOf(ctx);
    const time = z.string().regex(/^\d{2}:\d{2}$/, "Heure au format HH:MM.");
    const data = validate(
      z.object({
        slots: z.array(z.object({ weekday: z.coerce.number().int().min(0).max(6), startTime: time, endTime: time, isAvailable: z.boolean().optional() })).max(56),
      }),
      await ctx.body(),
    );
    const seen = new Set();
    const rows = [];
    for (const s of data.slots) {
      const key = `${s.weekday}|${s.startTime}|${s.endTime}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({ providerProfileId: profile.id, weekday: s.weekday, startTime: s.startTime, endTime: s.endTime, isAvailable: s.isAvailable ?? true });
    }
    await prisma.$transaction([
      prisma.providerAvailabilitySlot.deleteMany({ where: { providerProfileId: profile.id } }),
      prisma.providerAvailabilitySlot.createMany({ data: rows }),
    ]);
    return { items: await listSlots(profile.id) };
  });

  r.get("/planning", async (ctx) => {
    const profile = profileOf(ctx);
    const orders = await prisma.order.findMany({
      where: { providerProfileId: profile.id, status: { in: ["confirmee", "programmee", "en_cours"] } },
      include: { client: true },
      orderBy: [{ desiredDate: { sort: "asc", nulls: "last" } }, { id: "desc" }],
    });
    return {
      items: orders.map((o) => ({
        id: o.id,
        reference: o.reference,
        domain: o.domain,
        metier: o.metier,
        commune: o.commune,
        address: o.address ?? "",
        status: o.status,
        desiredDate: dateOnly(o.desiredDate),
        amount: o.providerAmount ?? 0,
        client: { fullName: o.client?.fullName ?? null, phone: o.client?.phone ?? "" },
        need: o.need,
      })),
    };
  });

  /* Gains et versements ----------------------------------------------------- */

  const listPayouts = async (profileId, status) =>
    prisma.providerPayout.findMany({
      where: { providerProfileId: profileId, ...(status ? { status } : {}) },
      include: { order: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });

  r.get("/gains", async (ctx) => {
    const profile = profileOf(ctx);
    const items = await listPayouts(profile.id);
    return {
      summary: await payoutSummary(profile.id),
      payoutMethod: profile.payoutMethod,
      payoutAccount: profile.payoutAccount,
      items: items.map((p) => S.payout(p)),
    };
  });

  /** Photo du profil : la photo d'identité du dossier, celle que voit le back-office. */
  r.get("/photo", async (ctx) => {
    const profile = profileOf(ctx);
    const row = await prisma.providerProfile.findUnique({ where: { id: profile.id }, select: { applicationDocuments: true, avatar: true } });
    if (row?.avatar) return { photo: row.avatar }; // photo de profil définie par l'admin
    const docs = row?.applicationDocuments && typeof row.applicationDocuments === "object" ? row.applicationDocuments : {};
    const doc = await resolveDocument(docs.photo, "photo");
    const ok = doc?.dataUrl && /^data:image\/(jpeg|png|webp);base64,/.test(doc.dataUrl);
    return { photo: ok ? doc.dataUrl : null };
  });

  r.get("/versements", async (ctx) => {
    const profile = profileOf(ctx);
    const status = ["a_verser", "verse", "annule"].includes(ctx.query.get("status")) ? ctx.query.get("status") : undefined;
    return { summary: await payoutSummary(profile.id), items: (await listPayouts(profile.id, status)).map((p) => S.payout(p)) };
  });

  r.get("/avis", async (ctx) => {
    const profile = profileOf(ctx);
    const items = await prisma.providerReview.findMany({ where: { providerProfileId: profile.id, status: "published" }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    const average = items.length ? Math.round((items.reduce((s, x) => s + x.rating, 0) / items.length) * 10) / 10 : null;
    const distribution = [5, 4, 3, 2, 1].map((star) => ({ star, count: items.filter((x) => x.rating === star).length }));
    return { items: items.map(S.review), average, count: items.length, distribution };
  });

  /* Missions ---------------------------------------------------------------- */

  r.get("/missions", async (ctx) => {
    const profile = approvedProfile(ctx);
    const orders = await prisma.order.findMany({
      where: { providerProfileId: profile.id, status: { not: "annulee" } },
      include: ORDER_WITH,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    const items = [];
    for (const o of orders) items.push(await serializeMission(o, (await activeTrip(o.id)) ?? (await lastTrip(o.id))));
    return { items, pendingOffers: items.filter((m) => m.needsResponse) };
  });

  r.get("/missions/pending-offers", async (ctx) => {
    const profile = approvedProfile(ctx);
    const orders = await prisma.order.findMany({ where: { providerProfileId: profile.id, status: "proposee" }, include: ORDER_WITH, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    const items = [];
    for (const o of orders) items.push(await serializeMission(o, null));
    return { items };
  });

  r.get("/missions/:id", async (ctx) => {
    const order = await providerOrder(ctx);
    return { item: await serializeMission(order, (await activeTrip(order.id)) ?? (await lastTrip(order.id))) };
  });

  r.post("/missions/:id/accept", async (ctx) => {
    const profile = approvedProfile(ctx);
    const id = ctx.id();
    // Mise à jour conditionnelle : seule une course encore « proposée » à ce prestataire passe.
    const order = await prisma.order.findFirst({ where: { id, providerProfileId: profile.id } });
    if (!order) throw notFound("Mission introuvable.");
    const next = order.desiredDate ? "programmee" : "confirmee";
    const { count } = await prisma.order.updateMany({ where: { id, providerProfileId: profile.id, status: "proposee" }, data: { status: next } });
    if (!count) throw new HttpError(422, "Cette course n’est plus en attente de réponse.");
    const fresh = await prisma.order.findUnique({ where: { id }, include: ORDER_WITH });
    await notify(fresh.clientId, {
      title: "Course acceptée",
      body: `${ctx.user.fullName || "Le prestataire"} a accepté la mission ${fresh.reference}.`,
      type: "order",
      link: `/client/commandes/${fresh.id}/suivi`,
    });
    const { notifyAdmins } = await import("../notify.js");
    await notifyAdmins({
      title: "Course acceptée",
      body: `${fresh.reference} acceptée par ${ctx.user.fullName || "le prestataire"}.`,
      type: "order",
      link: `/admin/commandes/${fresh.id}`,
      permission: "requests.view",
    }).catch(() => {});
    return { item: await serializeMission(fresh, null), message: "Course acceptée." };
  });

  r.post("/missions/:id/refuse", async (ctx) => {
    const profile = approvedProfile(ctx);
    const data = validate(z.object({ reason: optStr(500) }), await ctx.body());
    const id = ctx.id();
    const order = await prisma.order.findFirst({ where: { id, providerProfileId: profile.id } });
    if (!order) throw notFound("Mission introuvable.");
    const { count } = await prisma.order.updateMany({
      where: { id, providerProfileId: profile.id, status: "proposee" },
      data: { status: "nouvelle", providerProfileId: null },
    });
    if (!count) throw new HttpError(422, "Cette course n’est plus en attente de réponse.");
    const reason = data.reason ? ` Motif : ${data.reason}` : "";
    await notify(order.clientId, {
      title: "Course à réassigner",
      body: `Le prestataire a refusé la mission ${order.reference}. SaaCare vous propose un autre profil.${reason}`,
      type: "order",
      link: "/client/commandes",
    });
    const { notifyAdmins } = await import("../notify.js");
    await notifyAdmins({
      title: "Course refusée — à réassigner",
      body: `${order.reference} refusée par ${ctx.user.fullName}.${reason}`,
      type: "order",
      link: `/admin/commandes/${order.id}`,
    });
    return { ok: true, message: "Course refusée." };
  });

  /** Clôture de la mission par le prestataire : déclenche l'avis client et le versement. */
  r.post("/missions/:id/complete", async (ctx) => {
    const order = await providerOrder(ctx);
    if (!["confirmee", "programmee", "en_cours"].includes(order.status)) {
      throw new HttpError(422, "Seule une mission confirmée ou en cours peut être terminée.");
    }
    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.order.update({ where: { id: order.id }, data: { status: "terminee", completedAt: now } });
      await tx.orderTrip.updateMany({ where: { orderId: order.id, status: TRIP.EN_ROUTE }, data: { status: TRIP.ARRIVE, arrivedAt: now, endedAt: now } });
      await tx.providerProfile.update({ where: { id: order.providerProfileId }, data: { missions: { increment: 1 } } });
    });
    const fresh = await prisma.order.findUnique({ where: { id: order.id }, include: ORDER_WITH });
    await createPayoutForCompletedOrder(fresh);
    await notify(fresh.clientId, {
      title: "Mission terminée — donnez votre avis",
      body: `La mission ${fresh.reference} est terminée. Notez ${ctx.user.fullName || "votre prestataire"} en quelques secondes.`,
      type: "review_request",
      link: "/client/commandes",
    });
    return { item: await serializeMission(fresh, await lastTrip(fresh.id)), message: "Mission terminée." };
  });

  /* Trajet GPS -------------------------------------------------------------- */

  r.post("/missions/:id/trip", async (ctx) => {
    const order = await providerOrder(ctx);
    const profile = approvedProfile(ctx);
    if (!isTrackable(order)) {
      throw new HttpError(422, `Cette mission n’autorise pas le suivi de trajet (statut : ${order.status}).`);
    }
    const elsewhere = await prisma.orderTrip.findFirst({
      where: { providerProfileId: profile.id, status: TRIP.EN_ROUTE, orderId: { not: order.id } },
    });
    if (elsewhere) {
      throw new HttpError(409, "Un trajet est déjà en cours pour une autre mission. Terminez-le avant d’en démarrer un nouveau.", {
        activeOrderId: elsewhere.orderId,
      });
    }
    let trip = await activeTrip(order.id);
    if (!trip) {
      trip = await prisma.orderTrip.create({
        data: { orderId: order.id, providerProfileId: profile.id, status: TRIP.EN_ROUTE, startedAt: new Date() },
      });
      await notify(order.clientId, {
        title: "Votre prestataire est en route",
        body: `Le prestataire de la mission ${order.reference} se dirige vers vous. Suivez son arrivée en temps réel.`,
        type: "order",
        link: `/client/commandes/${order.id}/suivi`,
      });
      if (!["en_cours", "terminee"].includes(order.status)) {
        await prisma.order.update({ where: { id: order.id }, data: { status: "en_cours" } });
      }
    }
    const fresh = await prisma.order.findUnique({ where: { id: order.id }, include: ORDER_WITH });
    return { item: await serializeMission(fresh, trip) };
  });

  r.post("/missions/:id/location", async (ctx) => {
    const order = await providerOrder(ctx);
    const trip = await activeTrip(order.id);
    if (!trip) throw new HttpError(409, "Aucun trajet actif pour cette mission.");
    const data = validate(
      z.object({
        latitude: z.coerce.number().min(-90).max(90),
        longitude: z.coerce.number().min(-180).max(180),
        accuracy: optNum(0, 65535),
        heading: optNum(0, 360),
        speed: optNum(0, 300),
        recordedAt: optDate(),
      }),
      await ctx.body(),
    );
    const accuracy = data.accuracy !== undefined && data.accuracy !== null ? Math.round(data.accuracy) : null;
    if (accuracy !== null && accuracy > TRACKING.maxAccuracy) {
      return [
        {
          ignored: true,
          reason: "accuracy",
          message: `Position trop imprécise (${accuracy} m) — elle n’a pas été enregistrée.`,
          item: await trackingPayload(order, trip, false),
        },
        202,
      ];
    }
    let recordedAt = data.recordedAt ? new Date(data.recordedAt) : new Date();
    if (recordedAt.getTime() > Date.now() + 60_000 || recordedAt.getTime() < Date.now() - 6 * 3_600_000) recordedAt = new Date();

    const { latitude, longitude } = data;
    const heading = data.heading !== undefined && data.heading !== null ? Math.round(data.heading) : null;
    const lastLat = num(trip.lastLatitude);
    const lastLng = num(trip.lastLongitude);
    const shouldRecord =
      lastLat === null ||
      !trip.lastPositionAt ||
      Math.abs(recordedAt.getTime() - trip.lastPositionAt.getTime()) / 1000 >= TRACKING.minInterval ||
      distanceMeters(lastLat, lastLng, latitude, longitude) >= TRACKING.minDistance;

    const update = {
      lastLatitude: latitude,
      lastLongitude: longitude,
      lastAccuracy: accuracy,
      lastHeading: heading,
      lastSpeed: data.speed ?? null,
      lastPositionAt: recordedAt,
    };
    let pointsCount = trip.pointsCount;
    if (shouldRecord) {
      await prisma.orderTripPoint.create({
        data: { orderTripId: trip.id, latitude, longitude, accuracy, heading, speed: data.speed ?? null, recordedAt },
      });
      pointsCount += 1;
      if (pointsCount > TRACKING.maxPoints) {
        const obsolete = await prisma.orderTripPoint.findMany({
          where: { orderTripId: trip.id },
          orderBy: [{ recordedAt: "desc" }, { id: "desc" }],
          skip: TRACKING.maxPoints,
          take: 50,
          select: { id: true },
        });
        if (obsolete.length) {
          await prisma.orderTripPoint.deleteMany({ where: { id: { in: obsolete.map((o) => o.id) } } });
          pointsCount = Math.max(0, pointsCount - obsolete.length);
        }
      }
      update.pointsCount = pointsCount;
    }
    Object.assign(update, await refreshRoute({ ...trip, ...update }, num(order.latitude), num(order.longitude)));
    const saved = await prisma.orderTrip.update({ where: { id: trip.id }, data: update });
    return { recorded: shouldRecord, item: await trackingPayload(order, saved, false) };
  }, { limit: [40, 60, "location"] });

  r.post("/missions/:id/trip/arrived", async (ctx) => {
    const order = await providerOrder(ctx);
    const trip = await activeTrip(order.id);
    if (!trip) throw new HttpError(409, "Aucun trajet actif pour cette mission.");
    const now = new Date();
    const saved = await prisma.orderTrip.update({ where: { id: trip.id }, data: { status: TRIP.ARRIVE, arrivedAt: now, endedAt: now } });
    if (order.status !== TRACKING.statusOnArrival && order.status !== "terminee") {
      await prisma.order.update({ where: { id: order.id }, data: { status: TRACKING.statusOnArrival } });
    }
    await notify(order.clientId, {
      title: "Votre prestataire est arrivé",
      body: `Le prestataire de la mission ${order.reference} est arrivé sur place.`,
      type: "order",
      link: `/client/commandes/${order.id}/suivi`,
    });
    const fresh = await prisma.order.findUnique({ where: { id: order.id }, include: ORDER_WITH });
    return { item: await serializeMission(fresh, saved) };
  });

  r.post("/missions/:id/trip/cancel", async (ctx) => {
    const order = await providerOrder(ctx);
    const trip = await activeTrip(order.id);
    if (!trip) throw new HttpError(409, "Aucun trajet actif pour cette mission.");
    const saved = await prisma.orderTrip.update({ where: { id: trip.id }, data: { status: TRIP.ANNULE, endedAt: new Date() } });
    return { item: await serializeMission(order, saved) };
  });

  registerNotificationRoutes(r);
}

