/**
 * Transport temps réel du suivi de mission : interrogation espacée de l'API.
 *
 * Fonctionne partout (hébergement mutualisé, VPS, application mobile) sans
 * service WebSocket. Les intervalles se règlent par variables d'environnement.
 */

const VISIBLE_INTERVAL = Number(process.env.NEXT_PUBLIC_TRACKING_POLL_INTERVAL || 5000);
const HIDDEN_INTERVAL = Number(process.env.NEXT_PUBLIC_TRACKING_POLL_HIDDEN || 20000);
const MAX_BACKOFF = 60000;

export function realtimeDriver() {
  return "polling";
}

/**
 * Ouvre un flux de suivi pour une mission.
 *
 * @param {object}   options
 * @param {number}   options.orderId
 * @param {Function} options.fetcher   () => Promise<payload> — état complet du suivi
 * @param {Function} options.onUpdate  (payload) => void
 * @param {Function} [options.onStatus] ({ connected, driver, error }) => void
 * @returns {{ close: () => void, refreshNow: () => void }}
 */
export function subscribeToMission({ fetcher, onUpdate, onStatus }) {
  let closed = false;
  let timer = null;
  let failures = 0;

  const report = (status) => onStatus?.({ driver: "polling", ...status });

  const pull = async () => {
    if (closed) return;
    try {
      const payload = await fetcher();
      if (closed) return;
      failures = 0;
      report({ connected: true });
      onUpdate(payload);
    } catch (error) {
      if (closed) return;
      failures += 1;
      report({ connected: false, error });
    }
  };

  const scheduleNext = () => {
    if (closed) return;
    const base = document.visibilityState === "hidden" ? HIDDEN_INTERVAL : VISIBLE_INTERVAL;
    // Coupure réseau : on espace les tentatives au lieu de marteler le serveur.
    const delay = failures ? Math.min(base * 2 ** failures, MAX_BACKOFF) : base;
    timer = setTimeout(async () => {
      await pull();
      scheduleNext();
    }, delay);
  };

  const onVisibility = () => {
    if (document.visibilityState === "visible") {
      clearTimeout(timer);
      pull().then(scheduleNext);
    }
  };

  document.addEventListener("visibilitychange", onVisibility);
  pull().then(scheduleNext);

  return {
    refreshNow: pull,
    close() {
      closed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
