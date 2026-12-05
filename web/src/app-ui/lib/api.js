import { api as site } from "@/lib/api";

/**
 * Appels utilisés par les écrans du back-office, avec les noms de l'application mobile
 * (mobile/src/lib/api.js), branchés sur le client API du site (jeton de session web).
 */
export const api = {
  adminPendingProviders: () => site.adminPrestatairesPending(),
  adminProviders: () => site.adminPrestataires(),
  adminProvider: (id) => site.adminPrestataire(id),
  setProviderStatus: (id, status) => site.updateProviderStatus(id, status),
  adminUsers: () => site.superAdminUsers(),
  createAdminUser: (body) => site.createSuperAdminUser(body),
  updateAdminUser: (id, body) => site.updateSuperAdminUser(id, body),
  deleteAdminUser: (id) => site.deleteSuperAdminUser(id),
  adminOrders: () => site.adminOrders(),
  adminOrder: (id) => site.adminOrder(id),
  patchAdminOrder: (id, body) => site.patchAdminOrder(id, body),
  assignOrder: (id, body) => site.assignAdminOrder(id, body),
};
