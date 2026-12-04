import { arr, dateOnly, filled, iso, num } from "./util.js";
import { serializeTrip } from "./tracking.js";

/* Utilisateur ------------------------------------------------------------- */

export function publicUser(user) {
  const data = {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone ?? "",
    commune: user.commune ?? "",
    address: user.address ?? "",
    role: user.role,
    isSuperAdmin: Boolean(user.isSuperAdmin),
    hasPassword: filled(user.password),
    createdAt: iso(user.createdAt),
  };
  if (user.role === "prestataire") {
    const p = user.providerProfile;
    data.providerStatus = p?.status ?? "pending";
    data.providerProfile = p
      ? { id: p.id, status: p.status, domain: p.domain, metier: p.metier, bio: p.bio, zones: arr(p.zones) }
      : null;
  }
  return data;
}

export function adminUser(u) {
  return {
    id: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone ?? "",
    commune: u.commune ?? "",
    role: u.role,
    isSuperAdmin: Boolean(u.isSuperAdmin),
    createdAt: iso(u.createdAt),
  };
}

/* Prestataire (annuaire public) -------------------------------------------- */

export function publicProvider(p, detailed = false) {
  const item = {
    id: p.id,
    reference: p.reference,
    seal: p.seal,
    domainSlug: p.domain,
    domain: p.domain,
    metier: p.metier,
    initials: p.initials || (p.metier || "S").charAt(0),
    gender: p.gender,
    commune: p.user?.commune ?? "",
    zones: arr(p.zones),
    level: p.level || "Vérifié",
    rating: num(p.rating) ?? 0,
    reviews: p.reviews ?? 0,
    experience: p.experience ?? 0,
    languages: arr(p.languages),
    availability: p.availability || "planning",
    slots: arr(p.slots),
    licence: arr(p.licence),
    status: p.status,
    bio: p.bio ?? "",
    fullName: p.user?.fullName ?? null,
  };
  if (detailed) {
    Object.assign(item, {
      price: p.price ?? null,
      skills: arr(p.skills),
      trainings: arr(p.trainings),
      missions: p.missions ?? 0,
      hours: p.hours ?? 0,
      since: p.since ?? "",
      verifiedAt: p.verifiedAt ?? "",
      nextCheck: p.nextCheck ?? "",
      reviewsList: arr(p.reviewsList),
    });
  }
  return item;
}

/* Prestataire (back-office) ------------------------------------------------ */

const DOC_KEYS = ["photo", "identity", "cv", "motivationLetter"];

export function adminProvider(p, detailed = false, includeDocuments = false) {
  const docs = p.applicationDocuments && typeof p.applicationDocuments === "object" ? p.applicationDocuments : {};
  const u = p.user;
  const item = {
    id: p.id,
    status: p.status,
    domain: p.domain,
    metier: p.metier,
    bio: p.bio,
    zones: arr(p.zones),
    reference: p.reference,
    user: {
      id: u?.id ?? null,
      fullName: u?.fullName ?? null,
      email: u?.email ?? null,
      phone: u?.phone ?? null,
      commune: u?.commune ?? null,
      address: u?.address ?? null,
      createdAt: iso(u?.createdAt),
    },
    updatedAt: iso(p.updatedAt),
    createdAt: iso(p.createdAt),
    documentsSubmitted: Object.fromEntries(DOC_KEYS.map((k) => [k, filled(docs?.[k]?.dataUrl)])),
  };
  if (detailed) {
    Object.assign(item, {
      seal: p.seal,
      level: p.level,
      rating: num(p.rating) ?? 0,
      reviews: p.reviews,
      experience: p.experience,
      languages: arr(p.languages),
      availability: p.availability,
      slots: arr(p.slots),
      skills: arr(p.skills),
      trainings: arr(p.trainings),
      missions: p.missions,
      hours: p.hours,
      since: p.since,
      verifiedAt: p.verifiedAt,
      nextCheck: p.nextCheck,
      gender: p.gender,
      price: p.price ?? null,
      lastName: p.lastName || "",
      middleName: p.middleName || "",
      firstName: p.firstName || "",
      initials: p.initials || "",
      maritalStatus: p.maritalStatus || "",
      birthPlace: p.birthPlace || "",
      birthDate: dateOnly(p.birthDate),
      religion: p.religion || "",
      idType: p.idType || "",
      idIssuedAt: dateOnly(p.idIssuedAt),
      idExpiresAt: dateOnly(p.idExpiresAt),
      emergencyName: p.emergencyName || "",
      emergencyPhone: p.emergencyPhone || "",
      emergencyRelation: p.emergencyRelation || "",
      payoutMethod: p.payoutMethod || "mobile_money",
      payoutAccount: p.payoutAccount || "",
    });
    if (includeDocuments) {
      item.documents = Object.fromEntries(
        DOC_KEYS.map((k) => {
          const doc = docs?.[k];
          if (!doc || !filled(doc.dataUrl)) return [k, null];
          return [k, { name: String(doc.name ?? k), mime: String(doc.mime ?? "application/octet-stream"), dataUrl: String(doc.dataUrl) }];
        }),
      );
    }
  }
  return item;
}

/** Profil complet pour l'espace prestataire (sans les pièces jointes). */
export function ownProviderProfile(p) {
  if (!p) return null;
  const { applicationDocuments, ...rest } = p;
  return {
    ...rest,
    rating: num(p.rating) ?? 0,
    birthDate: dateOnly(p.birthDate),
    idIssuedAt: dateOnly(p.idIssuedAt),
    idExpiresAt: dateOnly(p.idExpiresAt),
    zones: arr(p.zones),
    languages: arr(p.languages),
    slots: arr(p.slots),
    skills: arr(p.skills),
    trainings: arr(p.trainings),
    createdAt: iso(p.createdAt),
    updatedAt: iso(p.updatedAt),
    documentsSubmitted: Object.fromEntries(DOC_KEYS.map((k) => [k, filled(applicationDocuments?.[k]?.dataUrl)])),
  };
}

/* Commandes ---------------------------------------------------------------- */

/** Commande vue par le client. `o` inclut providerProfile.user, review et (option) trip actif. */
export function clientOrder(o, activeTrip = null) {
  const review = o.review ?? null;
  return {
    id: o.id,
    reference: o.reference,
    domain: o.domain,
    metier: o.metier,
    commune: o.commune,
    address: o.address ?? "",
    latitude: num(o.latitude),
    longitude: num(o.longitude),
    frequency: o.frequency,
    desiredDate: dateOnly(o.desiredDate),
    need: o.need,
    status: o.status,
    amount: o.amount,
    provider: o.providerProfile
      ? {
          id: o.providerProfile.id,
          metier: o.providerProfile.metier,
          fullName: o.providerProfile.user?.fullName ?? null,
          reference: o.providerProfile.reference ?? null,
          phone: ["confirmee", "programmee", "en_cours"].includes(o.status) ? o.providerProfile.user?.phone ?? null : null,
          rating: num(o.providerProfile.rating) ?? 0,
        }
      : null,
    trip: serializeTrip(activeTrip),
    hasReview: Boolean(review),
    review: review ? { id: review.id, rating: review.rating, body: review.body ?? "" } : null,
    canReview: o.status === "terminee" && Boolean(o.providerProfileId) && !review,
    canCancel: ["nouvelle", "proposee", "confirmee", "programmee"].includes(o.status),
    completedAt: iso(o.completedAt),
    createdAt: iso(o.createdAt),
  };
}

export function adminOrder(o) {
  const p = o.providerProfile;
  return {
    id: o.id,
    reference: o.reference,
    domain: o.domain,
    metier: o.metier,
    commune: o.commune,
    address: o.address ?? "",
    latitude: num(o.latitude),
    longitude: num(o.longitude),
    frequency: o.frequency ?? "",
    status: o.status,
    amount: o.amount ?? 0,
    // Réservé à l'administration : rémunération convenue avec le prestataire et marge SaaCare.
    providerAmount: o.providerAmount ?? null,
    margin: o.amount && o.providerAmount != null ? o.amount - o.providerAmount : null,
    desiredDate: dateOnly(o.desiredDate),
    need: o.need,
    client: {
      id: o.client?.id ?? null,
      fullName: o.client?.fullName ?? null,
      email: o.client?.email ?? null,
      phone: o.client?.phone ?? null,
      commune: o.client?.commune ?? null,
      address: o.client?.address ?? null,
    },
    provider: p
      ? {
          id: p.id,
          metier: p.metier,
          domain: p.domain,
          fullName: p.user?.fullName ?? null,
          email: p.user?.email ?? null,
          phone: p.user?.phone ?? null,
          reference: p.reference,
          level: p.level,
          rating: num(p.rating) ?? 0,
        }
      : null,
    completedAt: iso(o.completedAt),
    createdAt: iso(o.createdAt),
    updatedAt: iso(o.updatedAt),
  };
}

export function assignableProvider(p, preferred) {
  return {
    id: p.id,
    fullName: p.user?.fullName ?? null,
    metier: p.metier,
    domain: p.domain,
    commune: p.user?.commune ?? null,
    reference: p.reference,
    rating: num(p.rating) ?? 0,
    reviews: p.reviews,
    level: p.level,
    preferred,
  };
}

/* Paiements, versements, messages, notifications --------------------------- */

export function clientPayment(p) {
  return {
    id: p.id,
    reference: p.reference,
    amount: p.amount,
    method: p.method,
    status: p.status,
    note: p.note,
    orderReference: p.order?.reference ?? null,
    orderId: p.orderId,
    createdAt: iso(p.createdAt),
  };
}

export function adminPayment(p) {
  return {
    id: p.id,
    reference: p.reference,
    amount: p.amount,
    method: p.method,
    status: p.status,
    note: p.note,
    orderId: p.orderId,
    orderReference: p.order?.reference ?? null,
    client: { id: p.client?.id ?? null, fullName: p.client?.fullName ?? null, email: p.client?.email ?? null },
    createdAt: iso(p.createdAt),
  };
}

export function payout(p, { withProvider = false } = {}) {
  const item = {
    id: p.id,
    reference: p.reference,
    grossAmount: p.grossAmount,
    commission: p.commission,
    amount: p.amount,
    method: p.method,
    status: p.status,
    transactionRef: p.transactionRef,
    note: p.note,
    orderId: p.orderId,
    orderReference: p.order?.reference ?? null,
    orderLabel: p.order ? p.order.metier || p.order.domain : null,
    paidAt: iso(p.paidAt),
    createdAt: iso(p.createdAt),
  };
  if (withProvider) {
    const pp = p.providerProfile;
    item.provider = pp
      ? {
          id: pp.id,
          fullName: pp.user?.fullName ?? null,
          phone: pp.user?.phone ?? null,
          reference: pp.reference,
          metier: pp.metier,
          payoutMethod: pp.payoutMethod,
          payoutAccount: pp.payoutAccount,
        }
      : null;
  }
  return item;
}

export function message(m) {
  return { id: m.id, thread: m.thread, body: m.body, fromStaff: m.fromStaff, createdAt: iso(m.createdAt) };
}

export function notification(n) {
  return {
    id: n.id,
    title: n.title,
    body: n.body ?? "",
    type: n.type,
    link: n.link ?? "",
    readAt: iso(n.readAt),
    createdAt: iso(n.createdAt),
  };
}

export function review(r) {
  return {
    id: r.id,
    rating: r.rating,
    body: r.body ?? "",
    authorName: r.authorName || "Client",
    orderId: r.orderId,
    status: r.status,
    createdAt: iso(r.createdAt),
  };
}

export function tariff(t) {
  return {
    id: t.id,
    domain: t.domain,
    serviceName: t.serviceName,
    unit: t.unit,
    unitLabel: t.unitLabel ?? "",
    durationLabel: t.durationLabel ?? "",
    amountMin: t.amountMin,
    amountMax: t.amountMax ?? null,
    currency: t.currency || "CDF",
    description: t.description ?? "",
    isActive: Boolean(t.isActive),
    sortOrder: t.sortOrder,
    createdAt: iso(t.createdAt),
    updatedAt: iso(t.updatedAt),
  };
}

export function appointment(a) {
  return {
    id: a.id,
    title: a.title,
    notes: a.notes ?? "",
    location: a.location ?? "",
    startsAt: iso(a.startsAt),
    endsAt: iso(a.endsAt),
    day: dateOnly(a.startsAt),
    attendeeName: a.attendeeName ?? "",
    attendeeEmail: a.attendeeEmail ?? "",
    reminderEnabled: Boolean(a.reminderEnabled),
    remindMinutesBefore: a.remindMinutesBefore,
    remindAt: iso(a.remindAt),
    reminderSentAt: iso(a.reminderSentAt),
    createdBy: a.creator ? { id: a.creator.id, fullName: a.creator.fullName, email: a.creator.email } : null,
    createdAt: iso(a.createdAt),
  };
}

export function missionNote(n) {
  return {
    id: n.id,
    type: n.type,
    severity: n.severity,
    body: n.body,
    author: n.author ? { id: n.author.id, fullName: n.author.fullName } : null,
    createdAt: iso(n.createdAt),
  };
}

export function serviceRequest(r) {
  return {
    id: r.id,
    reference: r.reference,
    service: r.service,
    commune: r.commune,
    frequency: r.frequency,
    desiredDate: dateOnly(r.desiredDate),
    dueDate: dateOnly(r.dueDate),
    firstName: r.firstName,
    phone: r.phone,
    email: r.email,
    address: r.address ?? "",
    need: r.need,
    providerReference: r.providerReference,
    status: r.status,
    source: r.source,
    createdAt: iso(r.createdAt),
  };
}

export function quoteRequest(r) {
  return {
    id: r.id,
    reference: r.reference,
    company: r.company,
    contactName: r.contactName,
    email: r.email,
    phone: r.phone,
    needType: r.needType,
    duration: r.duration,
    location: r.location,
    startDate: dateOnly(r.startDate),
    message: r.message ?? "",
    positions: arr(r.positions),
    status: r.status,
    createdAt: iso(r.createdAt),
  };
}
