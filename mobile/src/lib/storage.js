import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

/** Stockage clé/valeur : Preferences en natif (persistant, hors cache WebView), localStorage sinon. */
const native = () => Capacitor.isNativePlatform();

export async function getItem(key) {
  if (native()) return (await Preferences.get({ key })).value;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function setItem(key, value) {
  if (native()) {
    if (value == null) await Preferences.remove({ key });
    else await Preferences.set({ key, value });
    return;
  }
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* navigation privée */
  }
}
