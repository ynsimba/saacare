import { prisma } from "./db.js";
import { HttpError } from "./http.js";

/**
 * Contrôle d'accès de SaaCare Management : profils internes (rôles) et permissions par module.
 * Les super-admins ont toutes les permissions. Les autres membres de l'équipe (role = "admin")
 * cumulent les permissions des profils qui leur sont attribués (table user_roles).
 * Un profil peut être limité à un périmètre (`scope` = branche/domaine, ex. responsable de service).
 */

export const PERMISSIONS = [
  ["dashboard.view", "dashboard", "Voir le tableau de bord"],
  ["recruitment.view", "recruitment", "Consulter les candidatures"],
  ["recruitment.manage", "recruitment", "Présélection, entretiens et refus"],
  ["recruitment.approve", "recruitment", "Valider les dossiers et activer les prestataires"],
  ["compliance.view", "compliance", "Consulter la conformité"],
  ["compliance.kyc", "compliance", "Réaliser les vérifications KYC"],
  ["academy.manage", "academy", "Gérer les formations et évaluations Saa Academy"],
  ["providers.view", "providers", "Consulter les prestataires"],
  ["providers.manage", "providers", "Gérer les dossiers prestataires"],
  ["clients.view", "clients", "Consulter les clients"],
  ["clients.manage", "clients", "Gérer les clients"],
  ["services.manage", "services", "Gérer le catalogue et la tarification"],
  ["requests.view", "requests", "Consulter les demandes"],
  ["requests.manage", "requests", "Traiter les demandes et devis"],
  ["assignments.manage", "assignments", "Affecter les prestataires"],
  ["planning.view", "planning", "Consulter le planning"],
  ["planning.manage", "planning", "Gérer le planning et les remplacements"],
  ["attendance.manage", "attendance", "Gérer les présences et absences"],
  ["contracts.manage", "contracts", "Gérer les contrats"],
  ["billing.view", "billing", "Consulter la facturation"],
  ["billing.manage", "billing", "Gérer factures, devis et paiements"],
  ["payroll.manage", "payroll", "Gérer la paie et les commissions"],
  ["quality.manage", "quality", "Gérer évaluations et contrôles qualité"],
  ["incidents.manage", "incidents", "Gérer litiges et incidents"],
  ["communication.manage", "communication", "Notifications et messagerie"],
  ["reports.view", "reports", "Statistiques et exports"],
  ["settings.manage", "settings", "Utilisateurs, rôles et permissions"],
  ["audit.view", "audit", "Consulter le journal d'activité"],
];

const ALL = PERMISSIONS.map(([k]) => k);

/** Les 11 profils internes et leurs permissions par défaut. */
export const ROLES = [
  { key: "super_admin", name: "Super administrateur", description: "Configuration globale et permissions", permissions: ALL },
  {
    key: "direction",
    name: "Direction générale",
    description: "Supervision, statistiques et validations stratégiques",
    permissions: ["dashboard.view", "recruitment.view", "recruitment.approve", "compliance.view", "providers.view", "clients.view", "requests.view", "planning.view", "billing.view", "reports.view", "audit.view"],
  },
  {
    key: "rh",
    name: "Ressources humaines",
    description: "Recrutement, dossiers, contrats et présences",
    permissions: ["dashboard.view", "recruitment.view", "recruitment.manage", "compliance.view", "providers.view", "providers.manage", "contracts.manage", "attendance.manage", "planning.view"],
  },
  {
    key: "commercial",
    name: "Commercial",
    description: "Prospection, clients, devis et demandes",
    permissions: ["dashboard.view", "clients.view", "clients.manage", "requests.view", "requests.manage", "billing.view"],
  },
  {
    key: "operations",
    name: "Responsable des opérations",
    description: "Affectations, planning et remplacements",
    permissions: ["dashboard.view", "assignments.manage", "planning.view", "planning.manage", "attendance.manage", "providers.view", "clients.view", "requests.view"],
  },
  {
    key: "comptabilite",
    name: "Comptabilité",
    description: "Facturation, paie et paiements",
    permissions: ["dashboard.view", "billing.view", "billing.manage", "payroll.manage", "reports.view"],
  },
  {
    key: "qualite",
    name: "Responsable qualité",
    description: "Évaluations, incidents et contrôles",
    permissions: ["dashboard.view", "quality.manage", "incidents.manage", "providers.view", "clients.view"],
  },
  {
    key: "academy",
    name: "Responsable Academy",
    description: "Formations et certifications",
    permissions: ["dashboard.view", "academy.manage", "recruitment.view", "providers.view"],
  },
  {
    key: "conformite",
    name: "Responsable conformité",
    description: "KYC, assurances et vérifications",
    permissions: ["dashboard.view", "compliance.view", "compliance.kyc", "recruitment.view", "providers.view"],
  },
  {
    key: "support",
    name: "Support client",
    description: "Assistance, tickets et réclamations",
    permissions: ["dashboard.view", "clients.view", "requests.view", "incidents.manage", "communication.manage"],
  },
  {
    key: "responsable_service",
    name: "Responsable de service",
    description: "Supervision de sa branche uniquement",
    permissions: ["dashboard.view", "recruitment.view", "providers.view", "requests.view", "planning.view", "attendance.manage"],
    scoped: true,
  },
];

/** SQL d'initialisation des rôles et permissions (utilisé pour la migration). */
export function seedSql() {
  const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
  const lines = [];
  for (const [key, module, label] of PERMISSIONS) {
    lines.push(`INSERT INTO "permissions" ("key", "module", "label") VALUES (${q(key)}, ${q(module)}, ${q(label)}) ON CONFLICT ("key") DO NOTHING;`);
  }
  for (const r of ROLES) {
    lines.push(
      `INSERT INTO "roles" ("key", "name", "description", "is_system", "updated_at") VALUES (${q(r.key)}, ${q(r.name)}, ${q(r.description)}, true, now()) ON CONFLICT ("key") DO NOTHING;`,
    );
    lines.push(
      `INSERT INTO "role_permissions" ("role_id", "permission_id") SELECT r.id, p.id FROM "roles" r, "permissions" p WHERE r.key = ${q(r.key)} AND p.key IN (${r.permissions.map(q).join(", ")}) ON CONFLICT DO NOTHING;`,
    );
  }
  return lines.join("\n");
}

/* Résolution des accès ----------------------------------------------------- */

/**
 * Accès d'un utilisateur : { all, permissions: Set, scopes: Map<permission, Set<scope>|null>, roles }.
 * `scopes.get(p) === null` signifie sans restriction de périmètre.
 */
export async function loadAccess(user) {
  if (!user || user.role !== "admin") return { all: false, permissions: new Set(), scopes: new Map(), roles: [] };
  if (user.isSuperAdmin) return { all: true, permissions: new Set(ALL), scopes: new Map(), roles: [{ key: "super_admin", scope: "" }] };
  const rows = await prisma.userRole.findMany({
    where: { userId: user.id },
    include: { role: { include: { permissions: { include: { permission: true } } } } },
  });
  const roles = rows.map((x) => ({ key: x.role.key, scope: x.scope }));
  if (rows.some((x) => x.role.key === "super_admin" && !x.scope)) return { all: true, permissions: new Set(ALL), scopes: new Map(), roles };
  const permissions = new Set();
  const scopes = new Map();
  for (const ur of rows) {
    for (const rp of ur.role.permissions) {
      const key = rp.permission.key;
      permissions.add(key);
      if (!ur.scope) scopes.set(key, null);
      else if (scopes.get(key) !== null) scopes.set(key, new Set([...(scopes.get(key) || []), ur.scope]));
    }
  }
  return { all: false, permissions, scopes, roles };
}

export async function accessOf(ctx) {
  if (!ctx.access) ctx.access = await loadAccess(ctx.user);
  return ctx.access;
}

export async function can(ctx, permission) {
  const a = await accessOf(ctx);
  return a.all || a.permissions.has(permission);
}

/** Lève 403 si l'utilisateur n'a aucune des permissions indiquées. */
export async function requirePermission(ctx, ...permissions) {
  for (const p of permissions) if (await can(ctx, p)) return;
  throw new HttpError(403, "Vous n'avez pas les droits nécessaires pour cette action.");
}

/** Périmètre d'une permission : null = tout, sinon liste des branches/domaines autorisés. */
export async function scopeOf(ctx, permission) {
  const a = await accessOf(ctx);
  if (a.all) return null;
  const s = a.scopes.get(permission);
  return s === undefined || s === null ? null : [...s];
}
