import { Router } from "./router.js";
import { registerAdminRoutes } from "./routes/admin.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerClientRoutes } from "./routes/client.js";
import { registerPrestataireRoutes } from "./routes/prestataire.js";
import { registerPublicRoutes } from "./routes/public.js";
import { registerSuperAdminRoutes } from "./routes/superadmin.js";
import { registerTariffRoutes } from "./routes/tariffs.js";

/** Table de routage complète de l'API SaaCare (préfixe /api). */
export const api = new Router();

registerPublicRoutes(api);
registerAuthRoutes(api);
api.group("/client", { roles: ["client"] }, registerClientRoutes);
api.group("/prestataire", { roles: ["prestataire"] }, registerPrestataireRoutes);
api.group("/admin", { roles: ["admin"] }, (r) => {
  registerAdminRoutes(r);
  registerTariffRoutes(r);
  r.group("", { superAdmin: true }, registerSuperAdminRoutes);
});
