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

/** Barre d'état, écran de démarrage et bouton retour Android. */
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
  const handle = await App.addListener("backButton", ({ canGoBack }) => {
    const root = ["/client/", "/pro/", "/login/"].includes(window.location.pathname);
    if (canGoBack && !root) router.back();
    else App.minimizeApp();
  });
  return () => handle.remove();
}

/** Ouvre un lien externe (tél., WhatsApp, cartes) hors de la WebView. */
export function openExternal(url) {
  window.open(url, "_system");
}
