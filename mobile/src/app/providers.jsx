"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { setCurrency } from "@/lib/format";
import { SessionProvider } from "@/lib/session";
import { initNative, isNative } from "@/lib/native";
import InstallPrompt from "@/components/InstallPrompt";
import { OfflineBanner } from "@/components/NativeLayer";

export default function Providers({ children }) {
  const router = useRouter();
  useEffect(() => {
    let cleanup = () => {};
    initNative(router).then((fn) => (cleanup = fn));
    return () => cleanup();
  }, [router]);

  // PWA : service worker pour l'installation et l'usage hors ligne (pas dans l'app native ni en dev).
  useEffect(() => {
    if (isNative() || process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  // Devise d'affichage : relue au démarrage ; si elle a changé, les écrans sont redessinés.
  const [currencyKey, setCurrencyKey] = useState(0);
  useEffect(() => {
    api
      .config()
      .then((c) => {
        if (setCurrency(c.currency, c.usdRate)) setCurrencyKey((k) => k + 1);
      })
      .catch(() => {});
    const onChange = () => setCurrencyKey((k) => k + 1);
    window.addEventListener("saacare:currency", onChange);
    return () => window.removeEventListener("saacare:currency", onChange);
  }, []);

  return (
    <SessionProvider>
      <Fragment key={currencyKey}>{children}</Fragment>
      {/* Installation de l'app web, demandée depuis le site (?installer=1). */}
      <InstallPrompt />
      {/* Bandeau hors ligne / de nouveau en ligne. */}
      <OfflineBanner />
    </SessionProvider>
  );
}
