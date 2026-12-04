/**
 * Son des alertes SaaCare : deux notes courtes synthétisées (Web Audio), sans fichier à charger.
 * Les navigateurs bloquent le son avant toute interaction : le contexte audio est
 * « déverrouillé » au premier toucher / clic, puis réutilisé.
 */
const KEY = "saacare_sound";
let ctx = null;

function context() {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

let unlocked = false;
export function unlockAudio() {
  if (unlocked || typeof window === "undefined") return;
  const unlock = () => {
    const c = context();
    if (c && c.state === "suspended") c.resume().catch(() => {});
    unlocked = true;
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock);
}

export function soundEnabled() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(on) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* navigation privée */
  }
}

/** Joue le carillon des alertes (respecte la préférence « Son des alertes »). */
export function playChime({ force = false } = {}) {
  if (!force && !soundEnabled()) return;
  const c = context();
  if (!c) return;
  if (c.state === "suspended") c.resume().catch(() => {});
  const t0 = c.currentTime + 0.02;
  const master = c.createGain();
  master.gain.value = 0.55;
  master.connect(c.destination);
  // Mi6 puis La6 : clair et bref, reconnaissable sans être agressif.
  [
    [1318.5, 0],
    [1760, 0.14],
  ].forEach(([freq, delay]) => {
    const start = t0 + delay;
    for (const [mult, level] of [
      [1, 1],
      [2, 0.18],
    ]) {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.value = freq * mult;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.5 * level, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.45);
      osc.connect(gain).connect(master);
      osc.start(start);
      osc.stop(start + 0.5);
    }
  });
}
