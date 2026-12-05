/* Service worker SaaCare (PWA).
 * - Pages : réseau d'abord, copie en cache pour l'usage hors ligne.
 * - Ressources statiques (/_next/static, icônes, polices) : cache d'abord (fichiers versionnés).
 * - L'API (autre origine) et les requêtes non GET ne sont jamais interceptées.
 * - Push (Web Push VAPID) : affiche la notification système, relaie l'alerte à l'app ouverte
 *   (son + bandeau) et ouvre le bon écran au toucher.
 */
const VERSION = "saacare-v3";
const SHELL = ["/", "/login/", "/manifest.webmanifest", "/icone-192.png", "/icone-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(request, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match("/")) || Response.error()),
    );
    return;
  }

  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico|woff2?|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(request, copy));
            }
            return res;
          }),
      ),
    );
  }
});

// ------------------------------------------------------------------ notifications push

// Safari retire l'abonnement si un push n'affiche pas de notification : on l'affiche toujours (en silence si l'app est à l'écran).
const IS_SAFARI = /safari/i.test(self.navigator.userAgent) && !/chrome|chromium|crios|android/i.test(self.navigator.userAgent);

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "SaaCare", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "SaaCare";
  const url = data.url || "/notifications/";

  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const visible = wins.some((c) => c.visibilityState === "visible");
      wins.forEach((c) => c.postMessage({ type: "saacare:push", payload: { ...data, url } }));
      if (self.navigator.setAppBadge && typeof data.unread === "number") {
        (data.unread ? self.navigator.setAppBadge(data.unread) : self.navigator.clearAppBadge()).catch(() => {});
      }
      if (visible && !IS_SAFARI) return; // l'app joue le son et affiche son propre bandeau
      await self.registration.showNotification(title, {
        body: data.body || "",
        icon: "/icone-192.png",
        tag: data.id ? `n${data.id}` : undefined,
        renotify: Boolean(data.id),
        silent: visible,
        vibrate: [140, 70, 140],
        timestamp: Date.now(),
        data: { url },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/notifications/", self.location.origin);
  event.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const win = wins.find((c) => new URL(c.url).origin === self.location.origin);
      if (win) {
        await win.focus();
        win.postMessage({ type: "saacare:navigate", url: target.pathname + target.search });
        return;
      }
      await self.clients.openWindow(target.href);
    })(),
  );
});
