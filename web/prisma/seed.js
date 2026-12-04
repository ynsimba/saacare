/**
 * Données de démonstration (idempotent : relançable sans doublons).
 *   npm run db:seed
 *
 * Comptes (mot de passe « demo1234 ») :
 *   admin@saacare.cd (super-admin) · client@saacare.cd · prestataire@saacare.cd
 *   prestataire.pending@saacare.cd (dossier en attente)
 */
import "../load-env.mjs";
import { readFileSync } from "node:fs";
import { prisma } from "../src/server/db.js";
import { hashPassword } from "../src/server/auth.js";
import { seedDefaultTariffs } from "../src/server/routes/tariffs.js";
import { DEFAULT_SETTINGS } from "../src/server/settings.js";

const catalog = JSON.parse(readFileSync(new URL("./seed-data/providers.json", import.meta.url), "utf8"));
const daysFromNow = (n) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() + n);
  return d;
};
const minutesAgo = (n) => new Date(Date.now() - n * 60_000);

async function upsertUser(email, data) {
  return prisma.user.upsert({ where: { email }, update: data, create: { email, ...data } });
}

async function upsertProfile(userId, data) {
  return prisma.providerProfile.upsert({ where: { userId }, update: data, create: { userId, ...data } });
}

async function upsertOrder(reference, data) {
  return prisma.order.upsert({ where: { reference }, update: data, create: { reference, ...data } });
}

async function main() {
  const demo = await hashPassword("demo1234");

  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.platformSetting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  await upsertUser("admin@saacare.cd", {
    fullName: "Admin SaaCare",
    password: demo,
    role: "admin",
    isSuperAdmin: true,
    phone: "+243900000001",
    commune: "Gombe",
  });

  // Comptes de l'équipe : créés seulement si un mot de passe est fourni (jamais en dur dans le code).
  if (process.env.SEED_STAFF_PASSWORD) {
    const staffHash = await hashPassword(process.env.SEED_STAFF_PASSWORD);
    for (const [email, fullName, isSuperAdmin] of [
      ["bellezajohncy@saacare.com", "Belleza Johncy", false],
      ["sephorasoki@saacare.com", "Sephora Soki", false],
      ["yvesnsimba@saacare.com", "Yves Nsimba", true],
    ]) {
      await upsertUser(email, { fullName, password: staffHash, role: "admin", isSuperAdmin });
    }
  }

  const client = await upsertUser("client@saacare.cd", {
    fullName: "Aline Mbuyi",
    password: demo,
    role: "client",
    phone: "+243900000002",
    commune: "Ngaliema",
    address: "Avenue des Cliniques, réf. école Saint-Joseph",
  });

  const pendingUser = await upsertUser("prestataire.pending@saacare.cd", {
    fullName: "Prestataire En attente",
    password: demo,
    role: "prestataire",
    phone: "+243900000003",
    commune: "Limete",
  });
  await upsertProfile(pendingUser.id, {
    reference: "SAA-PENDING-001",
    status: "pending",
    domain: "kids-care",
    metier: "Nounou",
    initials: "P",
    gender: "F",
    bio: "Dossier en cours de validation.",
    zones: ["Limete", "Lemba"],
    availability: "week",
  });

  for (const row of catalog) {
    const user = await upsertUser(`provider.${row.reference.toLowerCase()}@saacare.cd`, {
      fullName: `Agent ${row.initials}`,
      password: demo,
      role: "prestataire",
      phone: "",
      commune: row.commune,
    });
    await upsertProfile(user.id, {
      reference: row.reference,
      seal: row.seal,
      status: "approved",
      domain: row.domainSlug,
      metier: row.metier,
      initials: row.initials,
      gender: row.gender,
      level: row.level,
      rating: row.rating,
      reviews: row.reviews,
      experience: row.experience,
      languages: row.languages,
      price: row.price ?? null,
      availability: row.availability,
      slots: row.slots,
      licence: row.licence ?? [],
      skills: row.skills,
      trainings: row.trainings,
      missions: row.missions,
      hours: row.hours,
      since: row.since,
      verifiedAt: row.verifiedAt,
      nextCheck: row.nextCheck,
      reviewsList: row.reviewsList,
      bio: `${row.metier} vérifié·e SaaCare — ${row.experience} ans d'expérience.`,
      zones: row.zones,
    });
  }

  const providerUser = await upsertUser("prestataire@saacare.cd", {
    fullName: "Prestataire Validé",
    password: demo,
    role: "prestataire",
    phone: "+243900000004",
    commune: "Gombe",
  });
  const provider = await upsertProfile(providerUser.id, {
    reference: "SAA-HM-DEMO",
    seal: "ST-26-DEMO",
    status: "approved",
    domain: "home",
    metier: "Aide-ménagère",
    initials: "PV",
    gender: "F",
    level: "Certifié",
    rating: 4.8,
    reviews: 12,
    experience: 5,
    languages: ["Français", "Lingala"],
    availability: "immediate",
    slots: ["Jour"],
    skills: ["Entretien courant", "Repassage"],
    trainings: ["Socle SaaCare"],
    missions: 18,
    hours: 96,
    since: "2026",
    verifiedAt: "08/2026",
    nextCheck: "08/2027",
    reviewsList: [],
    bio: "Prestataire vérifié SaaCare.",
    zones: ["Gombe", "Ngaliema"],
    payoutMethod: "mobile_money",
    payoutAccount: "+243 900 000 004",
  });

  /* Activité de démonstration (client ↔ prestataire de démo) ------------------ */

  const programmed = await upsertOrder("CMD-DEMO0001", {
    clientId: client.id,
    providerProfileId: provider.id,
    domain: "home",
    metier: "Aide-ménagère",
    commune: "Ngaliema",
    address: "Avenue des Cliniques, réf. école Saint-Joseph",
    latitude: -4.3369,
    longitude: 15.2663,
    frequency: "Hebdomadaire",
    desiredDate: daysFromNow(5),
    need: "Aide ménagère 3 matins par semaine pour un appartement 3 pièces.",
    status: "programmee",
    amount: 150000,
  });
  await upsertOrder("CMD-DEMO0002", {
    clientId: client.id,
    providerProfileId: null,
    domain: "kids-care",
    metier: "Nounou",
    commune: "Gombe",
    frequency: "Ponctuel",
    desiredDate: daysFromNow(12),
    need: "Garde d’enfants un samedi soir (18 h – 23 h).",
    status: "nouvelle",
    amount: 0,
  });
  await upsertOrder("CMD-DEMO0003", {
    clientId: client.id,
    providerProfileId: provider.id,
    domain: "home",
    metier: "Grand ménage",
    commune: "Gombe",
    frequency: "Ponctuel",
    desiredDate: null,
    need: "Grand nettoyage avant un déménagement.",
    status: "proposee",
    amount: 45000,
  });
  const tracking = await upsertOrder("CMD-DEMO0004", {
    clientId: client.id,
    providerProfileId: provider.id,
    domain: "home",
    metier: "Plombier",
    commune: "Kalamu",
    address: "Avenue Victoire, n°12",
    latitude: -4.3412,
    longitude: 15.3051,
    frequency: "Urgence",
    desiredDate: daysFromNow(0),
    need: "Fuite sous évier — prestataire en route, suivez son arrivée.",
    status: "en_cours",
    amount: 80000,
  });
  const done = await upsertOrder("CMD-DEMO0005", {
    clientId: client.id,
    providerProfileId: provider.id,
    domain: "home",
    metier: "Aide-ménagère",
    commune: "Lemba",
    frequency: "Hebdomadaire",
    desiredDate: daysFromNow(-20),
    need: "Ménage complet terminé.",
    status: "terminee",
    amount: 60000,
    completedAt: daysFromNow(-19),
  });
  const reviewed = await upsertOrder("CMD-DEMO0007", {
    clientId: client.id,
    providerProfileId: provider.id,
    domain: "home",
    metier: "Repassage",
    commune: "Ngaliema",
    frequency: "Ponctuel",
    desiredDate: daysFromNow(-40),
    need: "Repassage du linge de la semaine.",
    status: "terminee",
    amount: 30000,
    completedAt: daysFromNow(-39),
  });
  await upsertOrder("CMD-DEMO0006", {
    clientId: client.id,
    providerProfileId: null,
    domain: "assist",
    metier: "Accompagnant",
    commune: "Ngaliema",
    frequency: "Ponctuel",
    desiredDate: daysFromNow(-3),
    need: "Demande annulée — besoin reporté.",
    status: "annulee",
    amount: 0,
  });

  await prisma.providerReview.upsert({
    where: { orderId: reviewed.id },
    update: {},
    create: {
      providerProfileId: provider.id,
      orderId: reviewed.id,
      clientId: client.id,
      rating: 5,
      body: "Travail soigné et ponctuel, je recommande.",
      authorName: client.fullName,
    },
  });

  // Trajet en cours pour la démo du suivi GPS.
  await prisma.orderTrip.deleteMany({ where: { orderId: tracking.id } });
  const trip = await prisma.orderTrip.create({
    data: {
      orderId: tracking.id,
      providerProfileId: provider.id,
      status: "en_route",
      startedAt: minutesAgo(12),
      lastLatitude: -4.3485,
      lastLongitude: 15.298,
      lastAccuracy: 18,
      lastHeading: 45,
      lastSpeed: 4.2,
      lastPositionAt: new Date(Date.now() - 8000),
      pointsCount: 3,
      distanceMeters: 980,
      etaSeconds: 420,
      routeSource: "estimation",
      routeFromLatitude: -4.3485,
      routeFromLongitude: 15.298,
      routeComputedAt: new Date(Date.now() - 8000),
    },
  });
  await prisma.orderTripPoint.createMany({
    data: [
      [-4.352, 15.291, 11],
      [-4.35, 15.2945, 7],
      [-4.3485, 15.298, 0.2],
    ].map(([latitude, longitude, ago]) => ({ orderTripId: trip.id, latitude, longitude, accuracy: 20, recordedAt: minutesAgo(ago) })),
  });

  /* Paiements client et versements prestataire ------------------------------- */

  for (const [reference, data] of [
    ["PAY-DEMO0001", { amount: 75000, status: "paye", note: "Acompte Mobile Money", orderId: programmed.id }],
    ["PAY-DEMO0002", { amount: 75000, status: "en_attente", note: "Solde à confirmer", orderId: programmed.id }],
    ["PAY-DEMO0003", { amount: 60000, status: "paye", note: "Règlement mission", orderId: done.id }],
    ["PAY-DEMO0004", { amount: 30000, status: "paye", note: "Règlement mission", orderId: reviewed.id }],
  ]) {
    await prisma.payment.upsert({
      where: { reference },
      update: {},
      create: { reference, clientId: client.id, method: "mobile_money", ...data },
    });
  }
  for (const [reference, order, status, paidAt] of [
    ["VRS-DEMO0001", reviewed, "verse", daysFromNow(-35)],
    ["VRS-DEMO0002", done, "a_verser", null],
  ]) {
    const commission = Math.round(order.amount * 0.15);
    await prisma.providerPayout.upsert({
      where: { reference },
      update: {},
      create: {
        reference,
        providerProfileId: provider.id,
        orderId: order.id,
        grossAmount: order.amount,
        commission,
        amount: order.amount - commission,
        method: "mobile_money",
        status,
        paidAt,
        transactionRef: status === "verse" ? "MP2611.DEMO" : "",
      },
    });
  }

  /* Favoris, messages, notifications ---------------------------------------- */

  for (const [type, target] of [["provider", provider.reference], ["service", "kids-care"], ["service", "home"]]) {
    await prisma.clientFavorite.upsert({
      where: { userId_type_target: { userId: client.id, type, target } },
      update: {},
      create: { userId: client.id, type, target },
    });
  }

  await prisma.message.deleteMany({ where: { userId: client.id, thread: "support" } });
  await prisma.message.createMany({
    data: [
      { userId: client.id, thread: "support", body: "Bonjour, je voudrais confirmer les horaires de la demande CMD-DEMO0001.", fromStaff: false },
      { userId: client.id, thread: "support", body: "Bonjour Aline. Votre demande est confirmée pour 3 matins/semaine à Ngaliema. Un conseiller vous rappelle demain.", fromStaff: true },
    ],
  });

  await prisma.appNotification.deleteMany({ where: { userId: { in: [client.id, providerUser.id] } } });
  await prisma.appNotification.createMany({
    data: [
      { userId: client.id, title: "Commande confirmée", body: "Votre demande CMD-DEMO0001 a été confirmée par l’équipe SaaCare.", type: "order", link: "/client/commandes" },
      { userId: client.id, title: "Mission terminée — donnez votre avis", body: "La mission CMD-DEMO0005 est terminée. Notez votre prestataire.", type: "review_request", link: "/client/commandes" },
      { userId: client.id, title: "Paiement reçu", body: "L’acompte PAY-DEMO0001 a été enregistré.", type: "payment", link: "/client/paiements", readAt: new Date() },
      { userId: providerUser.id, title: "Nouvelle course proposée", body: "La course CMD-DEMO0003 (Grand ménage) vous est proposée. Acceptez ou refusez.", type: "mission_offer", link: "/prestataire/missions" },
      { userId: providerUser.id, title: "Gain en attente de versement", body: "Mission CMD-DEMO0005 terminée : 51 000 CDF vous seront versés par SaaCare.", type: "payout", link: "/prestataire/gains" },
    ],
  });

  const { created } = await seedDefaultTariffs();
  console.log(`Seed terminé (${catalog.length + 2} prestataires, ${created} tarif(s) ajouté(s)).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
