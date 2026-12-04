"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SessionProvider } from "@/lib/session";
import { initNative, isNative } from "@/lib/native";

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
  return <SessionProvider>{children}</SessionProvider>;
}
