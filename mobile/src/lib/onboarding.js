import { getItem, setItem } from "@/lib/storage";

/** Écrans de bienvenue : vus une seule fois, au premier lancement. */
const KEY = "saacare_onboarded";

export async function hasOnboarded() {
  return (await getItem(KEY)) === "1";
}

export async function markOnboarded() {
  await setItem(KEY, "1");
}

/**
 * Demande l'accès à la position (fenêtre système). Un délai dépassé ou un GPS indisponible
 * ne veulent pas dire refus : seule l'erreur 1 (PERMISSION_DENIED) compte comme « denied ».
 */
export function requestLocation() {
  return new Promise((resolve) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      resolve("unsupported");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => resolve("granted"),
      (err) => resolve(err.code === 1 ? "denied" : "granted"),
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
    );
  });
}

/* ----- Langue ----- */
const LANG_KEY = "saacare_lang";
export const LANGS = [
  { code: "fr", label: "Français", hint: "Langue par défaut" },
  { code: "en", label: "English", hint: "Default language: French" },
];

export async function getLang() {
  return (await getItem(LANG_KEY)) || "fr";
}

export async function saveLang(code) {
  await setItem(LANG_KEY, code);
  if (typeof document !== "undefined") document.documentElement.lang = code;
}
