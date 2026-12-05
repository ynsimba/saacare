import { Capacitor } from "@capacitor/core";

export const isNative = () => Capacitor.isNativePlatform();

/** Petit retour haptique (sans effet sur le web). */
export async function tap(style = "LIGHT") {
  if (!isNative()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle[style] ?? ImpactStyle.Light });
  } catch {
    /* plugin indisponible */
  }
}

export async function success() {
  if (!isNative()) return;
  try {
    const { Haptics, NotificationType } = await import("@capacitor/haptics");
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    /* plugin indisponible */
  }
}

/**
 * Actualise l'écran courant (tirer-pour-actualiser, retour du réseau) : chaque useLoad
 * monté recharge et ajoute sa promesse à `detail.waits`.
 */
export const REFRESH_EVENT = "saacare:refresh";
export async function refreshAll() {
  const waits = [];
  window.dispatchEvent(new CustomEvent(REFRESH_EVENT, { detail: { waits } }));
  await Promise.allSettled(waits);
}

/*
 * Sens de la prochaine transition d'écran : « forward » (ouvrir), « back » (retour)
 * ou « tab » (changement d'onglet, en fondu). Lu une fois par Guard au changement d'écran.
 */
let navHint = "forward";
export function setNav(kind) {
  navHint = kind;
}
export function takeNav() {
  const kind = navHint;
  navHint = "forward";
  return kind;
}
if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => setNav("back"));
}

/** Clavier natif : classe `keyboard-open` (barre d'onglets masquée) et champ actif gardé visible. */
async function initKeyboard() {
  const { Keyboard } = await import("@capacitor/keyboard");
  const show = await Keyboard.addListener("keyboardWillShow", () => {
    document.body.classList.add("keyboard-open");
    setTimeout(() => {
      const el = document.activeElement;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.scrollIntoView({ block: "center", behavior: "smooth" });
    }, 120);
  });
  const hide = await Keyboard.addListener("keyboardWillHide", () => document.body.classList.remove("keyboard-open"));
  return () => {
    show.remove();
    hide.remove();
  };
}

/** Barre d'état, écran de démarrage, clavier et bouton retour Android. */
export async function initNative(router) {
  if (!isNative()) return () => {};
  const [{ StatusBar, Style }, { SplashScreen }, { App }] = await Promise.all([
    import("@capacitor/status-bar"),
    import("@capacitor/splash-screen"),
    import("@capacitor/app"),
  ]);
  try {
    await StatusBar.setStyle({ style: Style.Light }); // texte sombre sur fond clair
    if (Capacitor.getPlatform() === "android") await StatusBar.setBackgroundColor({ color: "#F7F9F6" });
  } catch {
    /* ignore */
  }
  SplashScreen.hide().catch(() => {});
  const stopKeyboard = await initKeyboard().catch(() => () => {});
  const handle = await App.addListener("backButton", ({ canGoBack }) => {
    const root = ["/client/", "/pro/", "/admin/", "/login/"].includes(window.location.pathname);
    if (canGoBack && !root) {
      setNav("back");
      router.back();
    } else App.minimizeApp();
  });
  return () => {
    handle.remove();
    stopKeyboard();
  };
}

/** Ouvre un lien externe (tél., WhatsApp, cartes) hors de la WebView. */
export function openExternal(url) {
  window.open(url, "_system");
}
