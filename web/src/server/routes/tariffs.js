import { z } from "zod";
import { prisma } from "../db.js";
import { bool, notFound, optInt, optStr, validate } from "../http.js";
import * as S from "../serializers.js";

export const TARIFF_UNITS = ["heure", "journee", "nuit", "semaine", "mois", "seance", "forfait", "trimestre", "autre"];
export const TARIFF_DOMAINS = ["kids-care", "wale", "home", "driver", "tutora", "assist", "academy"];

const ORDER = [{ domain: "asc" }, { sortOrder: "asc" }, { serviceName: "asc" }];

function schema(partial) {
  const shape = {
    domain: z.enum(TARIFF_DOMAINS, { error: "Pôle invalide." }),
    serviceName: z.string({ error: "Le nom du service est obligatoire." }).trim().min(1, "Le nom du service est obligatoire.").max(255),
    unit: z.enum(TARIFF_UNITS, { error: "Unité invalide." }),
    unitLabel: optStr(255),
    durationLabel: optStr(255),
    amountMin: z.coerce.number({ error: "Montant minimum invalide." }).int().min(0).max(999_999_999),
    amountMax: z.preprocess((v) => (v === "" || v === undefined ? undefined : v === null ? null : Number(v)), z.number().int().min(0).max(999_999_999).nullable().optional()),
    currency: optStr(8),
    description: optStr(5000),
    isActive: bool().optional(),
    sortOrder: optInt(0, 9999),
  };
  let s = z.object(shape);
  if (partial) s = s.partial();
  return s.refine((d) => d.amountMax === null || d.amountMax === undefined || d.amountMin === undefined || d.amountMax >= d.amountMin, {
    path: ["amountMax"],
    message: "Le montant maximum doit être supérieur ou égal au minimum.",
  });
}

function toData(d, raw, partial) {
  const out = {};
  for (const k of ["domain", "serviceName", "unit", "amountMin", "isActive", "sortOrder", "description"]) {
    if (d[k] !== undefined) out[k] = d[k];
  }
  if ("unitLabel" in raw) out.unitLabel = d.unitLabel ?? "";
  if ("durationLabel" in raw) out.durationLabel = d.durationLabel ?? "";
  if ("amountMax" in raw) out.amountMax = d.amountMax ?? null;
  if ("currency" in raw || !partial) out.currency = d.currency || "CDF";
  return out;
}

const DEFAULT_CATALOG = [
  ["kids-care", "Garde d'enfants à la journée", "journee", "la journée (8 h)", "8 heures", "Une nounou vérifiée à votre domicile."],
  ["kids-care", "Garde de nuit", "nuit", "la nuit", "Une nuit", "Surveillance du sommeil et réveils de nuit."],
  ["kids-care", "Placement d'une nounou permanente", "mois", "au mois / permanent", "Poste permanent", "Recrutement, vérification, présentation et suivi."],
  ["kids-care", "SaaPaie", "mois", "par mois", "Par mois", "Contrat, bulletin de paie, CNSS et IPR."],
  ["kids-care", "Garde à l'heure", "heure", "l'heure", "Ponctuel", "Garde ponctuelle ou d'urgence."],
  ["wale", "Walé à domicile", "forfait", "selon durée", "Selon le nombre de jours", "Accompagnante au domicile de la maman."],
  ["wale", "Walé séjour", "forfait", "selon formule", "Séjour selon la formule", "Repos dans un espace aménagé."],
  ["wale", "Walé bien-être", "seance", "la séance / forfait", "Séances ou forfait", "Massages, soins corporels, alimentation et repos."],
  ["wale", "Option diaspora", "forfait", "supplément", "Selon la formule", "Compte rendu quotidien écrit et vocal."],
  ["home", "Ménage à l'heure", "heure", "l'heure", "3 heures minimum", "Entretien courant du domicile."],
  ["home", "Nettoyage complet de domicile", "journee", "la demi-journée", "Demi-journée", "Grand nettoyage pièce par pièce."],
  ["home", "Intervention plomberie ou électricité", "forfait", "diagnostic + 2 h", "Diagnostic + 2 heures", "Technicien vérifié."],
  ["home", "Placement d'un domestique permanent", "mois", "au mois / permanent", "Poste permanent", "Aide-ménagère, cuisinier ou jardinier."],
  ["home", "Entretien de bureaux et d'immeubles", "mois", "contrat mensuel", "12 à 24 mois", "Contrat B2B."],
  ["driver", "Chauffeur à la journée", "journee", "la journée (10 h)", "10 heures", "Votre véhicule, un chauffeur vérifié."],
  ["driver", "Chauffeur à l'heure", "heure", "l'heure", "Course ponctuelle", "Course ou rendez-vous."],
  ["driver", "Placement d'un chauffeur privé", "mois", "au mois / permanent", "Poste permanent", "Vous êtes l'employeur."],
  ["driver", "Chauffeur au mois — mise à disposition", "mois", "par mois", "12 à 24 mois", "SaaCare emploie et déclare le chauffeur."],
  ["tutora", "Cours à domicile", "seance", "la séance (1 h 30)", "1 h 30", "Un répétiteur vérifié chez vous."],
  ["tutora", "Préparation à l'examen d'État", "trimestre", "au trimestre", "Au trimestre", "Programme régulier pour classes d'examen."],
  ["tutora", "Cours à la semaine", "semaine", "la semaine", "Plusieurs séances", "Même répétiteur."],
  ["assist", "Accompagnement à domicile", "mois", "abonnement mensuel", "Abonnement mensuel", "Présence, aide au quotidien, courses et rendez-vous."],
  ["assist", "Offre diaspora", "mois", "abonnement mensuel", "Abonnement mensuel", "Rapport de visite avec photos et appel de contrôle."],
  ["assist", "Visites ponctuelles", "forfait", "la visite", "Ponctuel", "Accompagnement à un rendez-vous."],
  ["academy", "Socle SaaCare", "forfait", "la journée", "1 journée", "Savoir-être, hygiène, sécurité, premiers secours."],
  ["academy", "Spécialisations métier", "forfait", "le module", "2 à 5 jours", "Modules métier (Walé, cuisine, conduite…)."],
  ["academy", "Cycles certifiants", "forfait", "le cycle", "1 à 6 mois", "Auto-école, esthétique, informatique…"],
];

export async function seedDefaultTariffs() {
  let created = 0;
  let skipped = 0;
  for (const [i, [domain, serviceName, unit, unitLabel, durationLabel, description]] of DEFAULT_CATALOG.entries()) {
    const exists = await prisma.serviceTariff.findFirst({ where: { domain, serviceName, unit }, select: { id: true } });
    if (exists) {
      skipped += 1;
      continue;
    }
    await prisma.serviceTariff.create({
      data: { domain, serviceName, unit, unitLabel, durationLabel, description, amountMin: 0, amountMax: null, currency: "CDF", isActive: true, sortOrder: i },
    });
    created += 1;
  }
  return { created, skipped };
}

export function registerTariffRoutes(r) {
  r.get("/tarifs", async (ctx) => {
    const domain = ctx.query.get("domain");
    const active = ctx.query.get("active");
    const where = {};
    if (domain && TARIFF_DOMAINS.includes(domain)) where.domain = domain;
    if (active === "1" || active === "0") where.isActive = active === "1";
    const rows = await prisma.serviceTariff.findMany({ where, orderBy: ORDER, take: 1000 });
    return { items: rows.map(S.tariff), meta: { domains: TARIFF_DOMAINS, units: TARIFF_UNITS } };
  });

  r.post("/tarifs", async (ctx) => {
    const raw = await ctx.body();
    const d = validate(schema(false), raw);
    return [{ item: S.tariff(await prisma.serviceTariff.create({ data: toData(d, raw, false) })) }, 201];
  });

  r.post("/tarifs/seed-catalog", async () => {
    const { created, skipped } = await seedDefaultTariffs();
    const rows = await prisma.serviceTariff.findMany({ orderBy: ORDER });
    return {
      created,
      skipped,
      items: rows.map(S.tariff),
      message: created ? `${created} tarif(s) ajouté(s) depuis le catalogue.` : "Tous les services du catalogue sont déjà présents.",
    };
  });

  r.patch("/tarifs/:id", async (ctx) => {
    const raw = await ctx.body();
    const d = validate(schema(true), raw);
    const existing = await prisma.serviceTariff.findUnique({ where: { id: ctx.id() } });
    if (!existing) throw notFound("Tarif introuvable.");
    return { item: S.tariff(await prisma.serviceTariff.update({ where: { id: existing.id }, data: toData(d, raw, true) })) };
  });

  r.delete("/tarifs/:id", async (ctx) => {
    await prisma.serviceTariff.delete({ where: { id: ctx.id() } });
    return { ok: true };
  });
}
