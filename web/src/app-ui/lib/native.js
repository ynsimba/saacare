/**
 * Retours haptiques de l'application (Capacitor) : sur le web, simple vibration si le
 * navigateur la propose, sinon rien. Même signature que mobile/src/lib/native.js.
 */
const vibrate = (pattern) => {
  try {
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern);
  } catch {
    /* non pris en charge */
  }
};

export async function tap() {
  vibrate(8);
}

export async function success() {
  vibrate([10, 40, 10]);
}
