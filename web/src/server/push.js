import { createSign, sign as cryptoSign } from "node:crypto";
import http2 from "node:http2";
import webpush from "web-push";
import { prisma } from "./db.js";

/**
 * Notifications push SaaCare.
 *  - PWA (navigateur) : Web Push signé VAPID (VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY / VAPID_SUBJECT).
 *  - App Android : Firebase Cloud Messaging HTTP v1 (FCM_SERVICE_ACCOUNT, JSON du compte de service).
 *  - App iOS : APNs par jeton (APNS_KEY, APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID, APNS_PRODUCTION).
 * Un canal non configuré est simplement ignoré : la notification in-app reste créée.
 */

const env = (k) => (process.env[k] || "").trim();
const pem = (v) => v.replace(/\\n/g, "\n");

export const ANDROID_CHANNEL = "saacare_alertes";

// ---------------------------------------------------------------- configuration

let vapidReady = null;
function vapid() {
  if (vapidReady !== null) return vapidReady;
  const pub = env("VAPID_PUBLIC_KEY");
  const priv = env("VAPID_PRIVATE_KEY");
  vapidReady = Boolean(pub && priv);
  if (vapidReady) webpush.setVapidDetails(env("VAPID_SUBJECT") || "mailto:contact@saacare.com", pub, priv);
  return vapidReady;
}

function fcmAccount() {
  const raw = env("FCM_SERVICE_ACCOUNT");
  if (!raw) return null;
  try {
    const json = JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
    return json.client_email && json.private_key && json.project_id ? json : null;
  } catch {
    return null;
  }
}

const apnsConfigured = () => Boolean(env("APNS_KEY") && env("APNS_KEY_ID") && env("APNS_TEAM_ID"));

export function pushConfig() {
  return {
    vapidPublicKey: vapid() ? env("VAPID_PUBLIC_KEY") : null,
    web: vapid(),
    android: Boolean(fcmAccount()),
    ios: apnsConfigured(),
  };
}

// ---------------------------------------------------------------- liens

/** Traduit le lien d'une notification (chemins du site) en écran de l'application. */
export function appPath(link, role) {
  if (!link) return "/notifications/";
  const m = link.match(/commandes?\/(\d+)/);
  if (role === "client") return m ? `/client/commande/?id=${m[1]}` : "/client/commandes/";
  if (role === "admin") {
    if (/versement/.test(link)) return "/admin/versements/";
    if (/prestataire/.test(link)) return "/admin/prestataires/";
    if (/avis/.test(link)) return "/admin/avis/";
    return m ? `/admin/commande/?id=${m[1]}` : "/admin/commandes/";
  }
  if (/gains|versement/.test(link)) return "/pro/gains/";
  if (/mission/.test(link)) return m ? `/pro/mission/?id=${m[1]}` : "/pro/missions/";
  return "/pro/";
}

// ---------------------------------------------------------------- Web Push

async function sendWeb(device, payload) {
  await webpush.sendNotification(
    { endpoint: device.endpoint, keys: { p256dh: device.p256dh, auth: device.auth } },
    JSON.stringify(payload),
    { TTL: 24 * 3600, urgency: "high", topic: `n${payload.id}`, timeout: 8000 },
  );
}

// ---------------------------------------------------------------- FCM (Android)

let fcmToken = { value: null, exp: 0 };

const b64url = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");

async function fcmAccessToken(account) {
  if (fcmToken.value && fcmToken.exp > Date.now() + 60_000) return fcmToken.value;
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({
    iss: account.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(pem(account.private_key), "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
    signal: AbortSignal.timeout(8000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) throw new Error(`FCM auth ${res.status}`);
  fcmToken = { value: data.access_token, exp: Date.now() + (data.expires_in || 3600) * 1000 };
  return fcmToken.value;
}

async function sendFcm(device, payload, account) {
  const res = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await fcmAccessToken(account)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token: device.endpoint,
        notification: { title: payload.title, body: payload.body || undefined },
        data: { id: String(payload.id), url: payload.url, type: payload.type },
        android: {
          priority: "HIGH",
          ttl: "86400s",
          notification: {
            channel_id: ANDROID_CHANNEL,
            sound: "saacare",
            tag: `n${payload.id}`,
            color: "#01433D",
            notification_count: payload.unread || undefined,
          },
        },
      },
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (res.ok) return;
  const err = await res.json().catch(() => ({}));
  const status = err?.error?.status;
  const gone =
    res.status === 404 || status === "NOT_FOUND" || status === "UNREGISTERED" ||
    (err?.error?.details || []).some((d) => d.errorCode === "UNREGISTERED");
  throw Object.assign(new Error(`FCM ${res.status} ${status || ""}`), { statusCode: gone ? 410 : res.status });
}

// ---------------------------------------------------------------- APNs (iOS)

let apnsJwt = { value: null, iat: 0 };

function apnsToken() {
  const now = Math.floor(Date.now() / 1000);
  if (apnsJwt.value && now - apnsJwt.iat < 50 * 60) return apnsJwt.value;
  const unsigned = `${b64url({ alg: "ES256", kid: env("APNS_KEY_ID") })}.${b64url({ iss: env("APNS_TEAM_ID"), iat: now })}`;
  const sig = cryptoSign("sha256", Buffer.from(unsigned), { key: pem(env("APNS_KEY")), dsaEncoding: "ieee-p1363" }).toString("base64url");
  apnsJwt = { value: `${unsigned}.${sig}`, iat: now };
  return apnsJwt.value;
}

function sendApns(device, payload) {
  const host = env("APNS_PRODUCTION") === "false" ? "https://api.sandbox.push.apple.com" : "https://api.push.apple.com";
  const body = JSON.stringify({
    aps: { alert: { title: payload.title, body: payload.body || "" }, sound: "default", badge: payload.unread || 0, "thread-id": payload.type },
    id: payload.id,
    url: payload.url,
  });
  return new Promise((resolve, reject) => {
    const client = http2.connect(host);
    client.setTimeout(8000, () => client.destroy(new Error("APNs timeout")));
    client.on("error", reject);
    const req = client.request({
      ":method": "POST",
      ":path": `/3/device/${device.endpoint}`,
      authorization: `bearer ${apnsToken()}`,
      "apns-topic": env("APNS_BUNDLE_ID") || "cd.saacare.app",
      "apns-push-type": "alert",
      "apns-priority": "10",
      "apns-expiration": String(Math.floor(Date.now() / 1000) + 86400),
      "content-type": "application/json",
    });
    let status = 0;
    let text = "";
    req.on("response", (h) => (status = h[":status"]));
    req.on("data", (c) => (text += c));
    req.on("end", () => {
      client.close();
      if (status === 200) return resolve();
      let reason = "";
      try {
        reason = JSON.parse(text).reason;
      } catch {
        /* corps vide */
      }
      const gone = status === 410 || ["BadDeviceToken", "Unregistered", "DeviceTokenNotForTopic"].includes(reason);
      reject(Object.assign(new Error(`APNs ${status} ${reason}`), { statusCode: gone ? 410 : status }));
    });
    req.on("error", reject);
    req.end(body);
  });
}

// ---------------------------------------------------------------- envoi

/**
 * Envoie une notification à tous les appareils des utilisateurs donnés.
 * Ne lève jamais : un échec de push ne doit pas faire échouer l'action métier.
 */
export async function pushToUsers(userIds, notification) {
  const ids = [...new Set(userIds.filter(Boolean))];
  if (!ids.length) return;
  try {
    const devices = await prisma.pushDevice.findMany({
      where: { userId: { in: ids } },
      include: { user: { select: { role: true } } },
    });
    if (!devices.length) return;

    const unreadRows = await prisma.appNotification.groupBy({
      by: ["userId"],
      where: { userId: { in: ids }, readAt: null },
      _count: { _all: true },
    });
    const unread = Object.fromEntries(unreadRows.map((r) => [r.userId, r._count._all]));
    const account = fcmAccount();
    const gone = [];
    const used = [];

    await Promise.allSettled(
      devices.map(async (d) => {
        const payload = {
          id: notification.id ?? Date.now(),
          title: notification.title,
          body: notification.body || "",
          type: notification.type || "info",
          url: appPath(notification.link, d.user.role),
          unread: unread[d.userId] || 0,
        };
        try {
          if (d.kind === "web" && vapid()) await sendWeb(d, payload);
          else if (d.kind === "fcm" && account) await sendFcm(d, payload, account);
          else if (d.kind === "apns" && apnsConfigured()) await sendApns(d, payload);
          else return;
          used.push(d.id);
        } catch (err) {
          if (err?.statusCode === 404 || err?.statusCode === 410) gone.push(d.id);
          else console.warn(`[push] ${d.kind} #${d.id} : ${err?.message || err}`);
        }
      }),
    );

    if (gone.length) await prisma.pushDevice.deleteMany({ where: { id: { in: gone } } });
    if (used.length) await prisma.pushDevice.updateMany({ where: { id: { in: used } }, data: { lastUsedAt: new Date() } });
  } catch (err) {
    console.warn(`[push] ${err?.message || err}`);
  }
}
