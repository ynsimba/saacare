import { getItem, setItem } from "./storage";

const TOKEN_KEY = "saacare_token";
export const API_BASE = String(process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3000").replace(/\/$/, "");
export const SITE_URL = String(process.env.NEXT_PUBLIC_SITE_URL || "https://saacare.com").replace(/\/$/, "");
export const SESSION_EXPIRED = "saacare:session-expired";

let token = null;
let loaded = false;

export async function loadToken() {
  if (!loaded) {
    token = await getItem(TOKEN_KEY);
    loaded = true;
  }
  return token;
}

export async function saveToken(value) {
  token = value || null;
  loaded = true;
  await setItem(TOKEN_KEY, token);
}

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(path, { method = "GET", body } = {}) {
  await loadToken();
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError("Pas de connexion internet. Vérifiez votre réseau puis réessayez.", 0);
  }
  const data = (res.headers.get("content-type") || "").includes("application/json") ? await res.json() : null;

  if (res.status === 401 && token) {
    await saveToken(null);
    window.dispatchEvent(new CustomEvent(SESSION_EXPIRED));
  }
  if (!res.ok || !data) {
    const details = data?.details;
    const first = details && typeof details === "object" ? Object.values(details).flat()[0] : null;
    throw new ApiError(first || data?.error || data?.message || "Le service est momentanément indisponible.", res.status, details);
  }
  return data;
}

const q = (params) => {
  const s = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "")).toString();
  return s ? `?${s}` : "";
};

export const api = {
  // Compte
  login: (body) => request("/login", { method: "POST", body }),
  register: (body) => request("/register", { method: "POST", body }),
  registerCode: (email) => request("/register/code", { method: "POST", body: { email } }),
  forgotPassword: (email) => request("/password/forgot", { method: "POST", body: { email } }),
  me: () => request("/me"),
  updateMe: (body) => request("/me", { method: "PATCH", body }),
  logout: () => request("/logout", { method: "POST" }),

  // Catalogue public
  catalog: () => request("/catalog"),

  // Client
  clientDashboard: () => request("/client/dashboard"),
  clientOrders: (status) => request(`/client/orders${q({ status })}`),
  clientOrder: (id) => request(`/client/orders/${id}`),
  createOrder: (body) => request("/client/orders", { method: "POST", body }),
  cancelOrder: (id) => request(`/client/orders/${id}/cancel`, { method: "PATCH" }),
  reviewOrder: (id, body) => request(`/client/orders/${id}/review`, { method: "POST", body }),
  orderTracking: (id) => request(`/client/orders/${id}/tracking`),
  clientNotifications: () => request("/client/notifications"),
  clientReadAll: () => request("/client/notifications/read-all", { method: "POST" }),

  // Prestataire
  proDashboard: () => request("/prestataire/dashboard"),
  proMissions: () => request("/prestataire/missions"),
  proMission: (id) => request(`/prestataire/missions/${id}`),
  acceptMission: (id) => request(`/prestataire/missions/${id}/accept`, { method: "POST" }),
  refuseMission: (id, reason) => request(`/prestataire/missions/${id}/refuse`, { method: "POST", body: reason ? { reason } : {} }),
  completeMission: (id) => request(`/prestataire/missions/${id}/complete`, { method: "POST" }),
  startTrip: (id) => request(`/prestataire/missions/${id}/trip`, { method: "POST" }),
  pushLocation: (id, body) => request(`/prestataire/missions/${id}/location`, { method: "POST", body }),
  tripArrived: (id) => request(`/prestataire/missions/${id}/trip/arrived`, { method: "POST" }),
  proGains: () => request("/prestataire/gains"),
  proProfile: () => request("/prestataire/profil"),
  updateProProfile: (body) => request("/prestataire/profil", { method: "PATCH", body }),
  proReviews: () => request("/prestataire/avis"),
  proPhoto: () => request("/prestataire/photo"),
  providers: () => request("/providers"),
  provider: (id) => request(`/providers/${encodeURIComponent(id)}`),
  proNotifications: () => request("/prestataire/notifications"),
  proReadAll: () => request("/prestataire/notifications/read-all", { method: "POST" }),

  // Administration
  adminDashboard: () => request("/admin/dashboard"),
  adminPendingProviders: () => request("/admin/prestataires/pending"),
  adminProviders: () => request("/admin/prestataires"),
  adminProvider: (id) => request(`/admin/prestataires/${id}`),
  setProviderAvatar: (id, dataUrl) => request(`/admin/prestataires/${id}/avatar`, { method: "PUT", body: { dataUrl } }),
  removeProviderAvatar: (id) => request(`/admin/prestataires/${id}/avatar`, { method: "DELETE" }),
  setProviderStatus: (id, status) => request(`/admin/prestataires/${id}/status`, { method: "PATCH", body: { status } }),
  adminOrders: (status) => request(`/admin/commandes${q({ status })}`),
  adminOrder: (id) => request(`/admin/commandes/${id}`),
  patchAdminOrder: (id, body) => request(`/admin/commandes/${id}`, { method: "PATCH", body }),
  assignOrder: (id, body) => request(`/admin/commandes/${id}/assign`, { method: "POST", body }),
  adminPayouts: (status) => request(`/admin/versements${q({ status })}`),
  patchAdminPayout: (id, body) => request(`/admin/versements/${id}`, { method: "PATCH", body }),
  // Gestion des utilisateurs (super-administrateurs uniquement, contrôlé par le serveur).
  adminUsers: () => request("/admin/utilisateurs"),
  createAdminUser: (body) => request("/admin/utilisateurs", { method: "POST", body }),
  updateAdminUser: (id, body) => request(`/admin/utilisateurs/${id}`, { method: "PATCH", body }),
  deleteAdminUser: (id) => request(`/admin/utilisateurs/${id}`, { method: "DELETE" }),
  // Réglages, données et statistiques.
  config: () => request("/config"),
  adminSettings: () => request("/admin/parametres-plateforme"),
  saveAdminSettings: (settings) => request("/admin/parametres-plateforme", { method: "PUT", body: { settings } }),
  adminData: () => request("/admin/donnees"),
  adminBackup: () => request("/admin/donnees/backup"),
  adminPurge: (body) => request("/admin/donnees/purge", { method: "POST", body }),
  adminStats: () => request("/admin/statistiques"),
  adminReviews: () => request("/admin/avis"),
  patchAdminReview: (id, status) => request(`/admin/avis/${id}`, { method: "PATCH", body: { status } }),
  adminNotifications: () => request("/admin/notifications"),
  adminReadAll: () => request("/admin/notifications/read-all", { method: "POST" }),
};

/** Alertes selon le rôle connecté. */
const NOTIF_BASE = { prestataire: "/prestataire", admin: "/admin", client: "/client" };

export const notificationsFor = (role) => {
  const base = `${NOTIF_BASE[role] || "/client"}/notifications`;
  const own =
    role === "prestataire"
      ? { list: api.proNotifications, readAll: api.proReadAll }
      : role === "admin"
        ? { list: api.adminNotifications, readAll: api.adminReadAll }
        : { list: api.clientNotifications, readAll: api.clientReadAll };
  return {
    ...own,
    pushConfig: () => request(`${base}/push`),
    pushRegister: (body) => request(`${base}/push`, { method: "POST", body }),
    pushRemove: (endpoint) => request(`${base}/push/remove`, { method: "POST", body: { endpoint } }),
    pushTest: () => request(`${base}/push/test`, { method: "POST" }),
  };
};
