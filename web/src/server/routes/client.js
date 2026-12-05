import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, notFound, optDate, optInt, optNum, optStr, reqStr, validate } from "../http.js";
import { sendOrderConfirmation } from "../emails.js";
import { notify, notifyAdmins } from "../notify.js";
import { pushConfig, pushToUsers } from "../push.js";
import { paymentInstructions } from "../settings.js";
import * as S from "../serializers.js";
import { TRIP, activeTrip, isTrackable, lastTrip, trackingPayload } from "../tracking.js";
import { parseDateOnly, randomCode } from "../util.js";
import { SERVICE_DOMAINS, listApprovedProviders } from "./public.js";

const ORDER_INCLUDE = {
  providerProfile: { include: { user: true } },
  review: true,
  trips: { where: { status: TRIP.EN_ROUTE }, orderBy: { id: "desc" }, take: 1 },
};

const serializeClientOrder = (o) => S.clientOrder(o, o.trips?.[0] ?? null);

async function ownOrder(ctx, include = ORDER_INCLUDE) {
  const order = await prisma.order.findFirst({ where: { id: ctx.id(), clientId: ctx.user.id }, include });
  if (!order) throw notFound("Commande introuvable.");
  return order;
}

async function favoritesOf(userId) {
  const rows = await prisma.clientFavorite.findMany({ where: { userId } });
  return {
    providers: rows.filter((r) => r.type === "provider").map((r) => r.target),
    services: rows.filter((r) => r.type === "service").map((r) => r.target),
  };
}

const CANCELLABLE = ["nouvelle", "proposee", "confirmee", "programmee"];

export function registerClientRoutes(r) {
  r.get("/dashboard", async (ctx) => {
    const uid = ctx.user.id;
    const [orders, active, messages, unread, spent] = await Promise.all([
      prisma.order.count({ where: { clientId: uid } }),
      prisma.order.count({ where: { clientId: uid, status: { in: ["proposee", "confirmee", "programmee", "en_cours"] } } }),
      prisma.message.count({ where: { userId: uid, fromStaff: true } }),
      prisma.appNotification.count({ where: { userId: uid, readAt: null } }),
      prisma.payment.aggregate({ where: { clientId: uid, status: "paye" }, _sum: { amount: true } }),
    ]);
    return {
      stats: [
        { label: "Commandes", value: orders },
        { label: "Messages", value: messages },
        { label: "Notifications", value: unread },
      ],
      summary: { orders, activeOrders: active, unreadNotifications: unread, totalSpent: spent._sum.amount ?? 0 },
      message: "Bienvenue dans votre espace client SaaCare.",
      user: S.publicUser(ctx.user),
    };
  });

  r.get("/services", async () => ({ items: SERVICE_DOMAINS }));

  r.post("/orders", async (ctx) => {
    const data = validate(
      z.object({
        domain: reqStr(120, "Choisissez un service."),
        metier: optStr(120),
        commune: reqStr(120, "Indiquez la commune d’intervention."),
        frequency: optStr(80),
        desiredDate: optDate("Date souhaitée invalide."),
        need: reqStr(2000, "Décrivez votre besoin."),
        address: optStr(255),
        latitude: optNum(-90, 90),
        longitude: optNum(-180, 180),
        providerProfileId: optInt(1),
        tariffId: optInt(1),
      }),
      await ctx.body(),
    );

    let provider = null;
    if (data.providerProfileId) {
      provider = await prisma.providerProfile.findFirst({ where: { id: data.providerProfileId, status: "approved" }, include: { user: true } });
      if (!provider) throw new HttpError(422, "Ce prestataire n’est pas disponible.");
    }
    let amount = 0;
    let metier = data.metier ?? "";
    if (data.tariffId) {
      const t = await prisma.serviceTariff.findFirst({ where: { id: data.tariffId, isActive: true } });
      if (t) {
        amount = t.amountMin || 0;
        if (!metier) metier = t.serviceName;
      }
    }

    const order = await prisma.order.create({
      data: {
        reference: `CMD-${randomCode(8)}`,
        clientId: ctx.user.id,
        providerProfileId: provider?.id ?? null,
        domain: data.domain,
        metier,
        commune: data.commune,
        address: data.address ?? null,
        latitude: data.latitude ?? null,
        longitude: data.longitude ?? null,
        frequency: data.frequency ?? "",
        desiredDate: parseDateOnly(data.desiredDate),
        need: data.need,
        // Prestataire choisi par le client : la course lui est proposée directement.
        status: provider ? "proposee" : "nouvelle",
        amount,
      },
      include: ORDER_INCLUDE,
    });

    // E-mail de confirmation au client (no-reply ; un incident d'envoi n'empêche pas la commande).
    await sendOrderConfirmation(ctx.user, order, { provider });
    await notify(ctx.user.id, {
      title: "Commande créée",
      body: provider
        ? `Votre demande ${order.reference} a été envoyée à ${provider.user?.fullName || "votre prestataire"}. Vous serez notifié de sa réponse.`
        : `Votre demande ${order.reference} a été enregistrée. Un chargé de clientèle vous recontacte.`,
      type: "order",
      link: "/client/commandes",
    });
    // L'équipe suit chaque nouvelle commande (à assigner, ou en attente du prestataire choisi).
    await notifyAdmins({
      title: provider ? "Nouvelle commande — prestataire choisi" : "Nouvelle commande à assigner",
      body: provider
        ? `${order.reference} (${metier || order.domain}, ${order.commune}) : ${ctx.user.fullName || "un client"} a choisi ${provider.user?.fullName || "un prestataire"}. En attente de sa réponse.`
        : `${order.reference} (${metier || order.domain}, ${order.commune}) de ${ctx.user.fullName || "un client"} : proposez un prestataire.`,
      type: "order",
      link: `/admin/commandes/${order.id}`,
      permission: "requests.view",
    }).catch(() => {});
    if (provider?.userId) {
      await notify(provider.userId, {
        title: "Nouvelle course proposée",
        body: `La course ${order.reference} (${metier || order.domain}) vous est proposée par un client. Acceptez ou refusez.`,
        type: "mission_offer",
        link: "/prestataire/missions",
      });
    }
    await prisma.message.createMany({
      data: [
        { userId: ctx.user.id, thread: "support", body: `Nouvelle demande ${order.reference} (${order.domain}) — ${order.need}`, fromStaff: false },
        { userId: ctx.user.id, thread: "support", body: "Merci. L’équipe SaaCare a bien reçu votre demande et revient vers vous sous 24 h ouvrées.", fromStaff: true },
      ],
    });
    return [{ item: serializeClientOrder(order) }, 201];
  }, { limit: [20, 60, "orders"] });

  r.get("/orders", async (ctx) => {
    const status = ctx.query.get("status");
    const where = { clientId: ctx.user.id };
    if (status === "active") where.status = { in: ["nouvelle", "proposee", "confirmee", "programmee", "en_cours"] };
    else if (status === "history") where.status = { in: ["terminee", "annulee"] };
    const orders = await prisma.order.findMany({ where, include: ORDER_INCLUDE, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    return { items: orders.map(serializeClientOrder) };
  });

  r.get("/orders/:id", async (ctx) => {
    const order = await ownOrder(ctx, { ...ORDER_INCLUDE, payments: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] } });
    return {
      item: {
        ...serializeClientOrder(order),
        payments: order.payments.map((p) => S.clientPayment({ ...p, order })),
        trackingAllowed: isTrackable(order),
      },
    };
  });

  r.patch("/orders/:id/cancel", async (ctx) => {
    const order = await ownOrder(ctx);
    if (!CANCELLABLE.includes(order.status)) throw new HttpError(400, "Cette commande ne peut plus être annulée.");
    await prisma.order.update({ where: { id: order.id }, data: { status: "annulee" } });
    await prisma.orderTrip.updateMany({ where: { orderId: order.id, status: TRIP.EN_ROUTE }, data: { status: TRIP.ANNULE, endedAt: new Date() } });
    if (order.providerProfile?.userId) {
      await notify(order.providerProfile.userId, {
        title: "Course annulée par le client",
        body: `La mission ${order.reference} a été annulée par le client.`,
        type: "order",
        link: "/prestataire/missions",
      });
    }
    return { item: serializeClientOrder(await ownOrder(ctx)) };
  });

  r.post("/orders/:id/review", async (ctx) => {
    const data = validate(
      z.object({
        rating: z.coerce.number({ error: "Choisissez une note." }).int().min(1, "La note va de 1 à 5.").max(5, "La note va de 1 à 5."),
        body: optStr(2000),
      }),
      await ctx.body(),
    );
    const order = await ownOrder(ctx);
    if (order.status !== "terminee") throw new HttpError(400, "Vous ne pouvez noter qu’une mission terminée.");
    if (!order.providerProfileId) throw new HttpError(400, "Aucun prestataire associé à cette commande.");
    if (order.review) throw new HttpError(400, "Un avis a déjà été laissé pour cette commande.");

    const created = await prisma.$transaction(async (tx) => {
      const rv = await tx.providerReview.create({
        data: {
          providerProfileId: order.providerProfileId,
          orderId: order.id,
          clientId: ctx.user.id,
          rating: data.rating,
          body: data.body ?? null,
          authorName: ctx.user.fullName || "",
          status: "published",
        },
      });
      const stats = await tx.providerReview.aggregate({
        where: { providerProfileId: order.providerProfileId, status: "published" },
        _count: true,
        _avg: { rating: true },
      });
      await tx.providerProfile.update({
        where: { id: order.providerProfileId },
        data: { reviews: stats._count, rating: Math.round((stats._avg.rating ?? 0) * 10) / 10 },
      });
      return rv;
    });

    if (order.providerProfile?.userId) {
      await notify(order.providerProfile.userId, {
        title: `Nouvel avis : ${data.rating}/5`,
        body: `Un client a noté la mission ${order.reference}.`,
        type: "review",
        link: "/prestataire/avis",
      });
    }
    return [
      {
        item: { id: created.id, rating: created.rating, body: created.body ?? "", orderId: created.orderId, createdAt: created.createdAt?.toISOString() },
        order: serializeClientOrder(await ownOrder(ctx)),
      },
      201,
    ];
  }, { limit: [10, 60, "reviews"] });

  r.get("/orders/:id/tracking", async (ctx) => {
    const order = await ownOrder(ctx, { providerProfile: { include: { user: true } } });
    const trip = (await activeTrip(order.id)) ?? (await lastTrip(order.id));
    return { item: await trackingPayload(order, trip), trackingAllowed: isTrackable(order) };
  });

  r.patch("/orders/:id/address", async (ctx) => {
    const order = await ownOrder(ctx, { providerProfile: { include: { user: true } } });
    const raw = await ctx.body();
    const data = validate(z.object({ address: optStr(255), latitude: optNum(-90, 90), longitude: optNum(-180, 180) }), raw);
    const updated = await prisma.order.update({
      where: { id: order.id },
      data: {
        address: data.address ?? order.address,
        latitude: "latitude" in raw ? data.latitude ?? null : order.latitude,
        longitude: "longitude" in raw ? data.longitude ?? null : order.longitude,
      },
      include: { providerProfile: { include: { user: true } } },
    });
    return { item: await trackingPayload(updated, await activeTrip(order.id)) };
  });

  r.get("/providers", async (ctx) => ({
    items: await listApprovedProviders({
      domain: ctx.query.get("domain") || undefined,
      commune: ctx.query.get("commune") || undefined,
    }),
  }));

  r.get("/payments", async (ctx) => {
    const items = await prisma.payment.findMany({ where: { clientId: ctx.user.id }, include: { order: true }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    return { items: items.map(S.clientPayment), paymentInstructions: await paymentInstructions() };
  });

  r.post("/payments", async (ctx) => {
    const data = validate(
      z.object({
        orderId: z.coerce.number({ error: "Choisissez une commande." }).int().min(1),
        amount: z.coerce.number({ error: "Indiquez un montant." }).int().min(1, "Indiquez un montant."),
        method: z.enum(["mobile_money", "cash", "bank"], { error: "Moyen de paiement invalide." }),
        note: optStr(255),
      }),
      await ctx.body(),
    );
    const order = await prisma.order.findFirst({ where: { id: data.orderId, clientId: ctx.user.id } });
    if (!order) throw notFound("Commande introuvable.");
    const payment = await prisma.payment.create({
      data: {
        reference: `PAY-${randomCode(8)}`,
        clientId: ctx.user.id,
        orderId: order.id,
        amount: data.amount,
        method: data.method,
        status: "en_attente",
        note: data.note ?? "",
      },
      include: { order: true },
    });
    await notify(ctx.user.id, {
      title: "Paiement enregistré",
      body: `Paiement ${payment.reference} en attente de confirmation SaaCare.`,
      type: "payment",
      link: "/client/paiements",
    });
    return [{ item: S.clientPayment(payment), paymentInstructions: await paymentInstructions() }, 201];
  });

  r.get("/messages", async (ctx) => {
    const thread = ctx.query.get("thread") || "support";
    const items = await prisma.message.findMany({ where: { userId: ctx.user.id, thread }, orderBy: { createdAt: "asc" } });
    return { thread, items: items.map(S.message) };
  });

  r.post("/messages", async (ctx) => {
    const data = validate(z.object({ body: reqStr(2000, "Écrivez un message."), thread: optStr(64) }), await ctx.body());
    const thread = data.thread ?? "support";
    const created = await prisma.message.create({ data: { userId: ctx.user.id, thread, body: data.body, fromStaff: false } });
    if (thread === "support") {
      await prisma.message.create({
        data: { userId: ctx.user.id, thread: "support", body: "Message reçu. Un conseiller SaaCare vous répondra dès que possible.", fromStaff: true },
      });
    }
    const items = await prisma.message.findMany({ where: { userId: ctx.user.id, thread }, orderBy: { createdAt: "asc" } });
    return [{ thread, items: items.map(S.message), item: S.message(created) }, 201];
  }, { limit: [20, 60, "messages"] });

  registerNotificationRoutes(r);

  r.get("/favorites", async (ctx) => favoritesOf(ctx.user.id));

  r.post("/favorites/toggle", async (ctx) => {
    const data = validate(
      z.object({ type: z.enum(["provider", "service"], { error: "Type de favori invalide." }), target: reqStr(64, "Cible manquante.") }),
      await ctx.body(),
    );
    const where = { userId: ctx.user.id, type: data.type, target: data.target };
    const existing = await prisma.clientFavorite.findFirst({ where });
    if (existing) await prisma.clientFavorite.delete({ where: { id: existing.id } });
    else await prisma.clientFavorite.create({ data: where });
    return { saved: !existing, ...(await favoritesOf(ctx.user.id)) };
  });
}

/** Notifications : communes aux espaces client et prestataire. */
export function registerNotificationRoutes(r) {
  r.get("/notifications", async (ctx) => {
    const [items, unread] = await Promise.all([
      prisma.appNotification.findMany({ where: { userId: ctx.user.id }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 100 }),
      prisma.appNotification.count({ where: { userId: ctx.user.id, readAt: null } }),
    ]);
    return { items: items.map(S.notification), unread };
  });

  r.patch("/notifications/:id/read", async (ctx) => {
    const n = await prisma.appNotification.findFirst({ where: { id: ctx.id(), userId: ctx.user.id } });
    if (!n) throw notFound("Notification introuvable.");
    const updated = n.readAt ? n : await prisma.appNotification.update({ where: { id: n.id }, data: { readAt: new Date() } });
    return { ok: true, item: S.notification(updated) };
  });

  r.post("/notifications/read-all", async (ctx) => {
    await prisma.appNotification.updateMany({ where: { userId: ctx.user.id, readAt: null }, data: { readAt: new Date() } });
    return { ok: true };
  });

  // Push : clé publique VAPID et canaux disponibles.
  r.get("/notifications/push", async () => pushConfig());

  // Enregistre l'appareil courant (abonnement Web Push ou jeton FCM / APNs).
  r.post("/notifications/push", async (ctx) => {
    const data = validate(
      z.object({
        kind: z.enum(["web", "fcm", "apns"], { error: "Type d’appareil invalide." }),
        endpoint: reqStr(1024, "Abonnement manquant."),
        keys: z.object({ p256dh: reqStr(255), auth: reqStr(255) }).optional(),
      }),
      await ctx.body(),
    );
    if (data.kind === "web" && (!data.keys || !/^https:\/\//.test(data.endpoint))) throw new HttpError(422, "Abonnement Web Push invalide.");
    const fields = {
      userId: ctx.user.id,
      kind: data.kind,
      p256dh: data.keys?.p256dh ?? null,
      auth: data.keys?.auth ?? null,
      userAgent: (ctx.request.headers.get("user-agent") || "").slice(0, 255),
      lastUsedAt: new Date(),
    };
    // Un même appareil passe à l'utilisateur connecté (changement de compte).
    await prisma.pushDevice.upsert({ where: { endpoint: data.endpoint }, create: { endpoint: data.endpoint, ...fields }, update: fields });
    return { ok: true };
  });

  r.post("/notifications/push/remove", async (ctx) => {
    const data = validate(z.object({ endpoint: reqStr(1024, "Abonnement manquant.") }), await ctx.body());
    await prisma.pushDevice.deleteMany({ where: { endpoint: data.endpoint, userId: ctx.user.id } });
    return { ok: true };
  });

  // Notification d'essai envoyée à ses propres appareils.
  r.post("/notifications/push/test", async (ctx) => {
    const count = await prisma.pushDevice.count({ where: { userId: ctx.user.id } });
    if (!count) throw new HttpError(422, "Aucun appareil n’est abonné aux notifications.");
    await pushToUsers([ctx.user.id], { id: Date.now() % 1e9, title: "Notifications activées", body: "Vous recevrez ici vos alertes SaaCare en temps réel.", type: "info", link: "" });
    return { ok: true, devices: count };
  });
}
