import { Capacitor } from "@capacitor/core";
import { notificationsFor } from "./api";

/**
 * Notifications push.
 *  - PWA : Web Push (abonnement du service worker signé avec la clé publique VAPID du serveur).
 *  - App native : @capacitor/push-notifications (jeton FCM sur Android, APNs sur iOS).
 * Les événements reçus app ouverte sont relayés en `saacare:push` (rafraîchir, son, bandeau)
 * et les touchers sur une notification en `saacare:push-open` (navigation).
 */

export const PUSH_EVENT = "saacare:push";
export const PUSH_OPEN = "saacare:push-open";
export const PUSH_STATE = "saacare:push-state";
const OFF_KEY = "saacare_push_off";

const native = () => Capacitor.isNativePlatform();
const platform = () => Capacitor.getPlatform();
const emit = (name, detail) => window.dispatchEvent(new CustomEvent(name, { detail }));

function userDisabled() {
  try {
    return localStorage.getItem(OFF_KEY) === "1";
  } catch {
    return false;
  }
}
function setUserDisabled(off) {
  try {
    if (off) localStorage.setItem(OFF_KEY, "1");
    else localStorage.removeItem(OFF_KEY);
  } catch {
    /* navigation privée */
  }
}

function webSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

async function swRegistration() {
  if (!webSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return null;
  return reg.active ? reg : navigator.serviceWorker.ready;
}

function keyBytes(base64url) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

const sameKey = (a, b) => a && b && a.byteLength === b.byteLength && new Uint8Array(a).every((v, i) => v === b[i]);

let configCache = null;
async function serverConfig(role) {
  if (!configCache) configCache = notificationsFor(role).pushConfig().catch(() => null);
  const cfg = await configCache;
  if (!cfg) configCache = null;
  return cfg;
}

/** État affiché dans le profil. */
export async function pushStatus(role) {
  const cfg = await serverConfig(role);
  if (native()) {
    const configured = Boolean(platform() === "ios" ? cfg?.ios : cfg?.android);
    let permission = "prompt";
    try {
      const { PushNotifications } = await import("@capacitor/push-notifications");
      permission = (await PushNotifications.checkPermissions()).receive;
    } catch {
      /* plugin indisponible */
    }
    return { supported: true, configured, permission, enabled: configured && permission === "granted" && !userDisabled() };
  }
  if (!webSupported()) return { supported: false, configured: false, permission: "denied", enabled: false, reason: iosHint() };
  const reg = await swRegistration();
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return {
    supported: Boolean(reg),
    configured: Boolean(cfg?.web),
    permission: Notification.permission,
    enabled: Boolean(sub) && Notification.permission === "granted" && !userDisabled(),
    reason: reg ? null : "Le service worker n’est pas actif (version de développement).",
  };
}

function iosHint() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return ios
    ? "Sur iPhone, ajoutez d’abord SaaCare à l’écran d’accueil (Partager › Sur l’écran d’accueil), puis ouvrez-la depuis l’icône."
    : "Ce navigateur ne prend pas en charge les notifications push.";
}

// ---------------------------------------------------------------- natif

let nativeReady = null;
let pendingRole = null;

async function nativeSetup() {
  if (nativeReady) return nativeReady;
  nativeReady = (async () => {
    const { PushNotifications } = await import("@capacitor/push-notifications");
    if (platform() === "android") {
      await PushNotifications.createChannel({
        id: "saacare_alertes",
        name: "Alertes SaaCare",
        description: "Nouvelles missions, commandes, paiements et messages",
        importance: 5,
        visibility: 1,
        sound: "saacare",
        vibration: true,
        lights: true,
        lightColor: "#1FA67A",
      }).catch(() => {});
    }
    await PushNotifications.addListener("registration", ({ value }) => {
      if (!pendingRole || !value) return;
      notificationsFor(pendingRole)
        .pushRegister({ kind: platform() === "ios" ? "apns" : "fcm", endpoint: value })
        .then(() => emit(PUSH_STATE))
        .catch(() => {});
      try {
        localStorage.setItem("saacare_push_token", value);
      } catch {
        /* ignore */
      }
    });
    await PushNotifications.addListener("pushNotificationReceived", (n) => {
      emit(PUSH_EVENT, { title: n.title, body: n.body, url: n.data?.url, foreground: true });
    });
    await PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => {
      emit(PUSH_OPEN, { url: notification?.data?.url || "/notifications/" });
    });
    return PushNotifications;
  })();
  return nativeReady;
}

// ---------------------------------------------------------------- web

let webListening = false;
function webListen() {
  if (webListening || !webSupported()) return;
  webListening = true;
  navigator.serviceWorker.addEventListener("message", (e) => {
    if (e.data?.type === "saacare:push") emit(PUSH_EVENT, { ...e.data.payload, foreground: true });
    if (e.data?.type === "saacare:navigate") emit(PUSH_OPEN, { url: e.data.url });
  });
}

async function webSubscribe(role, cfg) {
  const reg = await swRegistration();
  if (!reg) throw new Error("Notifications indisponibles : le service worker n’est pas actif.");
  const key = keyBytes(cfg.vapidPublicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options?.applicationServerKey, key)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const json = sub.toJSON();
  await notificationsFor(role).pushRegister({ kind: "web", endpoint: json.endpoint, keys: json.keys });
  emit(PUSH_STATE);
}

// ---------------------------------------------------------------- API publique

/** À l'ouverture de l'app : écoute les événements et renouvelle l'abonnement déjà autorisé. */
export async function syncPush(role) {
  if (!role) return;
  try {
    if (native()) {
      const cfg = await serverConfig(role);
      if (!(platform() === "ios" ? cfg?.ios : cfg?.android)) return; // sans Firebase/APNs, register() ferait planter l'app
      const PN = await nativeSetup();
      if (userDisabled() || (await PN.checkPermissions()).receive !== "granted") return;
      pendingRole = role;
      await PN.register();
      return;
    }
    webListen();
    if (userDisabled() || !webSupported() || Notification.permission !== "granted") return;
    const cfg = await serverConfig(role);
    if (cfg?.web) await webSubscribe(role, cfg);
  } catch {
    /* hors ligne ou refus : la cloche in-app reste active */
  }
}

/** Demande l'autorisation puis abonne l'appareil. Lève une erreur lisible en cas d'échec. */
export async function enablePush(role) {
  const cfg = await serverConfig(role);
  if (native()) {
    if (!(platform() === "ios" ? cfg?.ios : cfg?.android)) throw new Error("Les notifications de l’application ne sont pas encore configurées sur le serveur.");
    const PN = await nativeSetup();
    let { receive } = await PN.checkPermissions();
    if (receive !== "granted") receive = (await PN.requestPermissions()).receive;
    if (receive !== "granted") throw new Error("Autorisez les notifications SaaCare dans les réglages du téléphone.");
    setUserDisabled(false);
    pendingRole = role;
    await PN.register();
    return;
  }
  if (!webSupported()) throw new Error(iosHint());
  if (!cfg?.web) throw new Error("Les notifications push ne sont pas encore configurées sur le serveur.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notifications bloquées : autorisez-les dans les réglages du navigateur pour ce site.");
  setUserDisabled(false);
  webListen();
  await webSubscribe(role, cfg);
}

/**
 * Demande seulement l'autorisation (onboarding, avant connexion) : aucun abonnement ici.
 * Une fois connecté, syncPush() abonne l'appareil si l'autorisation est accordée.
 * Renvoie "granted", "denied" ou "unsupported".
 */
export async function requestPushPermission() {
  try {
    if (native()) {
      const { PushNotifications } = await import("@capacitor/push-notifications");
      let { receive } = await PushNotifications.checkPermissions();
      if (receive !== "granted") receive = (await PushNotifications.requestPermissions()).receive;
      return receive === "granted" ? "granted" : "denied";
    }
    if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    return (await Notification.requestPermission()) === "granted" ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

/** Désabonne cet appareil (préférence mémorisée : pas de réabonnement automatique). */
export async function disablePush(role) {
  setUserDisabled(true);
  await detachPush(role);
}

/** Détache l'appareil du compte (déconnexion) sans changer la préférence. */
export async function detachPush(role) {
  try {
    if (native()) {
      const token = localStorage.getItem("saacare_push_token");
      if (token && role) await notificationsFor(role).pushRemove(token).catch(() => {});
      return;
    }
    const reg = await swRegistration();
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (!sub) return;
    if (role) await notificationsFor(role).pushRemove(sub.endpoint).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  } catch {
    /* ignore */
  }
}

export async function testPush(role) {
  return notificationsFor(role).pushTest();
}
