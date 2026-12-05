import { Router } from "./router.js";
import { registerAdminRoutes } from "./routes/admin.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerClientRoutes } from "./routes/client.js";
import { registerDashboardRoutes } from "./routes/dashboard.js";
import { registerManagementRoutes } from "./routes/management.js";
import { registerPrestataireRoutes } from "./routes/prestataire.js";
import { registerPublicRoutes } from "./routes/public.js";
import { registerRecruitmentRoutes } from "./routes/recruitment.js";
import { registerSuperAdminRoutes } from "./routes/superadmin.js";
import { registerTariffRoutes } from "./routes/tariffs.js";

/** Table de routage complète de l'API SaaCare (préfixe /api). */
export const api = new Router();

registerPublicRoutes(api);
registerAuthRoutes(api);
api.group("/client", { roles: ["client"] }, registerClientRoutes);
api.group("/prestataire", { roles: ["prestataire"] }, registerPrestataireRoutes);
api.group("/admin", { roles: ["admin"] }, (r) => {
  registerManagementRoutes(r);
  registerDashboardRoutes(r);
  registerRecruitmentRoutes(r);
  registerAdminRoutes(r);
  registerTariffRoutes(r);
  r.group("", { superAdmin: true }, registerSuperAdminRoutes);
});

/*
 * Routes d'exploitation antérieures au module RBAC : rattachées à la permission du module
 * correspondant (lecture ; les écritures demandent la permission de gestion).
 */
const LEGACY_PERMISSIONS = [
  [/^\/admin\/dashboard/, ["dashboard.view"], ["dashboard.view"]],
  [/^\/admin\/clients/, ["clients.view"], ["clients.manage"]],
  [/^\/admin\/(commandes|missions|rendez-vous|leads)/, ["requests.view", "planning.view"], ["requests.manage", "assignments.manage", "planning.manage"]],
  [/^\/admin\/(paiements|versements|rapports)/, ["billing.view"], ["billing.manage"]],
  [/^\/admin\/avis/, ["quality.manage"], ["quality.manage"]],
  [/^\/admin\/(tarifs|parametres-plateforme)/, ["services.manage", "settings.manage"], ["services.manage", "settings.manage"]],
];
for (const route of api.routes) {
  if (route.opts.perm || route.opts.superAdmin || !route.pattern.startsWith("/admin/")) continue;
  const rule = LEGACY_PERMISSIONS.find(([re]) => re.test(route.pattern));
  if (rule) route.opts = { ...route.opts, perm: route.method === "GET" ? rule[1] : rule[2] };
}

