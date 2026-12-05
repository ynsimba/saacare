import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, optDate, optInt, optStr, reqStr, validate } from "../http.js";
import { ensureProviderIdentity } from "../identity.js";
import { contactRecipients, mailConfigured, rowsToHtml, sendMail } from "../mail.js";
import { notifyAdmins } from "../notify.js";
import { publicProvider, tariff } from "../serializers.js";
import { dateOnly, parseDateOnly, randomCode } from "../util.js";

/** Pôles de service SaaCare (catalogue commun au site et à l'application). */
export const SERVICE_DOMAINS = [
  { slug: "kids-care", name: "Saa Kids Care", tagline: "Nounous et gardes d’enfants vérifiées" },
  { slug: "wale", name: "Saa Walé", tagline: "Accompagnement post-partum" },
  { slug: "home", name: "Saa Home", tagline: "Aide à domicile et corps de métier" },
  { slug: "driver", name: "Saa Driver", tagline: "Chauffeurs vérifiés" },
  { slug: "tutora", name: "Saa Tutora", tagline: "Répétiteurs" },
  { slug: "assist", name: "Saa Assist", tagline: "Accompagnement personnes âgées" },
  { slug: "academy", name: "Saa Academy", tagline: "Formation et certification" },
];

const email = z.string({ error: "L’e-mail est obligatoire." }).trim().email("Indiquez une adresse e-mail valide.").max(190);

function providerFilter({ domain, commune }) {
  const where = { status: "approved" };
  if (domain) where.domain = domain;
  if (commune) {
    where.OR = [{ zones: { array_contains: [commune] } }, { user: { commune } }];
  }
  return where;
}

export async function listApprovedProviders({ domain, commune } = {}) {
  const rows = await prisma.providerProfile.findMany({
    where: providerFilter({ domain, commune }),
    include: { user: true },
    orderBy: { id: "desc" },
  });
  const out = [];
  for (const p of rows) out.push(publicProvider({ ...(await ensureProviderIdentity(p)), user: p.user }, true));
  return out;
}

async function sendLeadMail(payload) {
  const recipients = contactRecipients();
  if (!recipients.length) return;
  try {
    await sendMail({
      to: recipients,
      replyTo: payload.replyEmail ? `${payload.replyName} <${payload.replyEmail}>` : undefined,
      subject: `[SaaCare] ${payload.type} ${payload.reference} — ${payload.subject}`,
      html: rowsToHtml(`${payload.type} ${payload.reference}`, payload.rows),
      text: Object.entries(payload.rows).map(([k, v]) => `${k} : ${v}`).join("\n"),
    });
  } catch (err) {
    console.error("[mail] lead", payload.reference, err?.message);
  }
}

export function registerPublicRoutes(r) {
  r.get("/health", async () => {
    await prisma.$queryRaw`SELECT 1`;
    return { ok: true, service: "saacare-api" };
  });

  /* Catalogue public : pôles + grille tarifaire active (application mobile). */
  /** Réglages publics de l'application : devise d'affichage et taux de change. */
  r.get("/config", async () => {
    const { allSettings } = await import("../settings.js");
    const s = await allSettings();
    const rate = Number(s.usd_rate);
    return { currency: s.currency === "USD" ? "USD" : "CDF", usdRate: Number.isFinite(rate) && rate > 0 ? rate : 2800 };
  });

  r.get("/catalog", async () => {
    const tariffs = await prisma.serviceTariff.findMany({
      where: { isActive: true },
      orderBy: [{ domain: "asc" }, { sortOrder: "asc" }, { serviceName: "asc" }],
    });
    return {
      items: SERVICE_DOMAINS.map((d) => ({
        ...d,
        services: tariffs.filter((t) => t.domain === d.slug).map(tariff),
      })),
    };
  });

  r.post("/contact", async (ctx) => {
    const data = validate(
      z.object({
        name: reqStr(120, "Le nom est obligatoire."),
        email,
        subject: reqStr(190, "L’objet est obligatoire."),
        message: reqStr(5000, "Le message est obligatoire."),
      }),
      await ctx.body(),
    );
    const requestId = ctx.request.headers.get("x-request-id") || crypto.randomUUID();
    if (!mailConfigured() && process.env.NODE_ENV === "production") {
      throw new HttpError(503, "Impossible d’envoyer le message pour le moment. Réessayez ou écrivez-nous directement.");
    }
    try {
      await sendMail({
        to: contactRecipients(),
        replyTo: `${data.name} <${data.email}>`,
        subject: `[Contact SaaCare] ${data.subject}`,
        html: rowsToHtml("Nouveau message de contact", { Nom: data.name, "E-mail": data.email, Objet: data.subject, Message: data.message }),
        text: `${data.name} <${data.email}>\n${data.subject}\n\n${data.message}`,
      });
    } catch (err) {
      console.error("[mail] contact", requestId, err?.message);
      throw new HttpError(503, "Impossible d’envoyer le message pour le moment. Réessayez ou écrivez-nous directement.", { requestId });
    }
    return { ok: true, message: "Message envoyé.", requestId };
  }, { limit: [8, 60, "contact"] });

  r.post("/requests", async (ctx) => {
    const data = validate(
      z.object({
        service: reqStr(120, "Le service est obligatoire."),
        commune: reqStr(120, "La commune est obligatoire."),
        frequency: optStr(80),
        date: optDate(),
        desiredDate: optDate(),
        dueDate: optDate(),
        firstName: reqStr(120, "Le prénom est obligatoire."),
        phone: reqStr(40, "Le téléphone est obligatoire."),
        email,
        address: optStr(2000),
        need: reqStr(5000, "Décrivez votre besoin."),
        providerReference: optStr(64),
      }),
      await ctx.body(),
    );
    const item = await prisma.serviceRequest.create({
      data: {
        reference: `REF-${randomCode(8)}`,
        service: data.service,
        commune: data.commune,
        frequency: data.frequency ?? "",
        desiredDate: parseDateOnly(data.desiredDate ?? data.date),
        dueDate: parseDateOnly(data.dueDate),
        firstName: data.firstName,
        phone: data.phone,
        email: data.email,
        address: data.address ?? null,
        need: data.need,
        providerReference: data.providerReference ?? null,
        status: "nouvelle",
        source: ctx.request.headers.get("x-client") === "mobile" ? "mobile" : "web",
      },
    });
    await notifyAdmins({
      title: "Nouvelle demande de service",
      body: `${item.reference} — ${item.service} · ${item.commune} (${item.firstName})`,
      type: "lead",
      link: "/admin/demandes",
    });
    await sendLeadMail({
      type: "Demande de service",
      reference: item.reference,
      subject: `${item.service} · ${item.commune}`,
      replyEmail: item.email,
      replyName: item.firstName,
      rows: {
        Service: item.service,
        Commune: item.commune,
        Fréquence: item.frequency || "—",
        "Date souhaitée": dateOnly(item.desiredDate) ?? "—",
        "Date d’accouchement": dateOnly(item.dueDate) ?? "—",
        Prénom: item.firstName,
        Téléphone: item.phone,
        "E-mail": item.email,
        Adresse: item.address || "—",
        Besoin: item.need,
        Prestataire: item.providerReference || "—",
      },
    });
    return [{ reference: item.reference, ok: true }, 201];
  }, { limit: [10, 60, "requests"] });

  r.post("/quotes/request", async (ctx) => {
    const data = validate(
      z.object({
        company: reqStr(190, "L’entreprise est obligatoire."),
        contactName: reqStr(120, "Le nom du contact est obligatoire."),
        email,
        phone: reqStr(40, "Le téléphone est obligatoire."),
        needType: reqStr(120, "Le type de besoin est obligatoire."),
        duration: optStr(120),
        location: optStr(190),
        startDate: optDate(),
        message: optStr(5000),
        positions: z
          .array(z.object({ metier: optStr(120), qty: optInt(1, 999) }))
          .max(40)
          .optional()
          .nullable(),
      }),
      await ctx.body(),
    );
    const item = await prisma.quoteRequest.create({
      data: {
        reference: `DEV-${randomCode(8)}`,
        company: data.company,
        contactName: data.contactName,
        email: data.email,
        phone: data.phone,
        needType: data.needType,
        duration: data.duration ?? "",
        location: data.location ?? "",
        startDate: parseDateOnly(data.startDate),
        message: data.message ?? null,
        positions: data.positions ?? [],
        status: "nouvelle",
      },
    });
    await notifyAdmins({
      title: "Nouvelle demande de devis",
      body: `${item.reference} — ${item.company} (${item.contactName})`,
      type: "lead",
      link: "/admin/devis",
    });
    const positions = (data.positions ?? []).filter((p) => p.metier).map((p) => `${p.metier} × ${p.qty ?? 1}`).join(", ");
    await sendLeadMail({
      type: "Demande de devis",
      reference: item.reference,
      subject: `${item.company} · ${item.needType}`,
      replyEmail: item.email,
      replyName: item.contactName,
      rows: {
        Entreprise: item.company,
        Contact: item.contactName,
        "E-mail": item.email,
        Téléphone: item.phone,
        "Type de besoin": item.needType,
        Durée: item.duration || "—",
        Lieu: item.location || "—",
        Début: dateOnly(item.startDate) ?? "—",
        Postes: positions || "—",
        Message: item.message || "—",
      },
    });
    return [{ reference: item.reference }, 201];
  }, { limit: [10, 60, "quotes"] });

  r.get("/providers", async (ctx) => ({
    items: await listApprovedProviders({
      domain: ctx.query.get("domaine") || ctx.query.get("domain") || undefined,
      commune: ctx.query.get("commune") || undefined,
    }),
  }));

  r.get("/providers/verify", async (ctx) => {
    const seal = String(ctx.query.get("seal") || "").trim().toUpperCase();
    if (!seal) throw new HttpError(422, "Indiquez un numéro de sceau.");
    const profile = await prisma.providerProfile.findFirst({ where: { status: "approved", seal }, include: { user: true } });
    if (!profile) return { item: null, valid: false };
    return { valid: true, item: publicProvider(profile, true) };
  }, { limit: [30, 60, "verify"] });

  r.get("/providers/:reference", async (ctx) => {
    const ref = ctx.params.reference;
    let profile = null;
    if (/^\d+$/.test(ref)) {
      profile = await prisma.providerProfile.findFirst({ where: { id: Number(ref), status: "approved" }, include: { user: true } });
    }
    if (!profile) {
      profile = await prisma.providerProfile.findFirst({ where: { reference: ref, status: "approved" }, include: { user: true } });
    }
    if (!profile) throw new HttpError(404, "Prestataire introuvable.");
    const ensured = await ensureProviderIdentity(profile);
    const reviews = await prisma.providerReview.findMany({
      where: { providerProfileId: profile.id, status: "published" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
    });
    const item = publicProvider({ ...ensured, user: profile.user }, true);
    // Avis vérifiés laissés après une mission, en plus des témoignages historiques.
    item.verifiedReviews = reviews.map((rv) => ({
      id: rv.id,
      rating: rv.rating,
      body: rv.body ?? "",
      firstName: (rv.authorName || "Client").split(" ")[0],
      date: dateOnly(rv.createdAt),
    }));
    return { item };
  });
}
