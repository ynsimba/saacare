"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Loader2, X } from "lucide-react";
import { useSession, homeFor } from "@/lib/session";
import { notificationsFor } from "@/lib/api";
import { appLink } from "@/lib/format";
import { tap } from "@/lib/native";
import { PUSH_EVENT, PUSH_OPEN, syncPush } from "@/lib/push";
import { playChime, unlockAudio } from "@/lib/sound";
import TabBar from "./TabBar";

/** Bandeau d'alerte instantanée (app ouverte). */
function AlertToast({ alert, onOpen, onClose }) {
  useEffect(() => {
    if (!alert) return;
    const id = setTimeout(onClose, 6000);
    return () => clearTimeout(id);
  }, [alert, onClose]);
  if (!alert) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:justify-end lg:px-6 lg:pt-6" role="status" aria-live="polite">
      <div key={alert.key} className="toast-in pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-[1.4rem] bg-white p-3.5 shadow-[0_18px_40px_-16px_rgb(19_32_27/0.35)] ring-1 ring-ink-900/[0.06]">
        <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-start gap-3 text-left">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-flame-100 text-flame-500">
            <Bell className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 pt-0.5">
            <span className="block truncate font-extrabold">{alert.title}</span>
            {alert.body && <span className="line-clamp-2 block text-sm text-ink-600">{alert.body}</span>}
          </span>
        </button>
        <button type="button" onClick={onClose} className="grid size-8 shrink-0 place-items-center rounded-xl text-ink-600 hover:bg-paper" aria-label="Fermer l’alerte">
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export function Splash() {
  return (
    <div className="hero-bg grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-4 text-white">
        <img src="/icone-512.png" alt="" className="size-20 rounded-3xl bg-white p-2 shadow-xl" />
        <Loader2 className="size-5 animate-spin opacity-70" aria-label="Chargement" />
      </div>
    </div>
  );
}

/** Protège un espace par rôle et affiche la barre d'onglets. */
export default function Guard({ role, children, tabbar = true }) {
  const { user, ready } = useSession();
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const allowed = user && (!role || user.role === role);

  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace("/login/");
    else if (role && user.role !== role) router.replace(homeFor(user));
  }, [ready, user, role, router]);

  const [alert, setAlert] = useState(null);
  const lastUnread = useRef(null);
  const lastTopId = useRef(null);
  const handledId = useRef(null); // alerte déjà annoncée par le push : pas de doublon au relevé suivant

  // Récupère les alertes ; une hausse des non-lues déclenche son + bandeau (même sans push autorisé).
  const poll = useCallback(async () => {
    if (!user) return;
    try {
      const res = await notificationsFor(user.role).list();
      const items = res.items || [];
      const count = res.unread ?? items.filter((n) => !n.readAt).length;
      const newest = items.find((n) => !n.readAt);
      const fresh = lastUnread.current !== null && count > lastUnread.current && newest && newest.id !== lastTopId.current;
      lastUnread.current = count;
      if (newest) lastTopId.current = newest.id;
      setUnread(count);
      if (fresh && newest.id !== handledId.current) {
        playChime();
        tap("MEDIUM");
        setAlert({ key: newest.id, title: newest.title, body: newest.body, to: appLink(newest.link, user.role) || "/notifications/" });
      }
    } catch {
      /* hors ligne */
    }
  }, [user]);

  useEffect(() => {
    if (!allowed) return;
    lastUnread.current = null;
    unlockAudio();
    syncPush(user.role);
    poll();
    const id = setInterval(() => document.visibilityState === "visible" && poll(), 20000);
    const onVisible = () => document.visibilityState === "visible" && poll();
    const onPush = (e) => {
      const d = e.detail || {};
      if (d.title) {
        handledId.current = d.id ?? null;
        playChime();
        tap("MEDIUM");
        setAlert({ key: `p${d.id ?? Date.now()}`, title: d.title, body: d.body, to: d.url || "/notifications/" });
      }
      poll();
    };
    const onOpen = (e) => e.detail?.url && router.push(e.detail.url);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(PUSH_EVENT, onPush);
    window.addEventListener(PUSH_OPEN, onOpen);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(PUSH_EVENT, onPush);
      window.removeEventListener(PUSH_OPEN, onOpen);
    };
  }, [allowed, user, poll, router]);

  const closeAlert = useCallback(() => setAlert(null), []);

  if (!ready || !allowed) return <Splash />;
  return (
    <>
      <div className={tabbar ? "lg:pl-72" : ""}>{children}</div>
      {tabbar && <TabBar role={user.role} badge={unread} />}
      <AlertToast
        alert={alert}
        onClose={closeAlert}
        onOpen={() => {
          router.push(alert.to);
          setAlert(null);
        }}
      />
    </>
  );
}
