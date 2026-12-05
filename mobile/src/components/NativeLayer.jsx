"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, WifiOff, Wifi } from "lucide-react";
import { isNative, refreshAll, tap } from "@/lib/native";

/*
 * Comportements « natifs » partagés : bandeau hors ligne et tirer-pour-actualiser.
 * Les écrans n'ont rien à faire : useLoad écoute l'événement d'actualisation.
 */

/** Bandeau de connexion : visible hors ligne, puis « De nouveau en ligne » au retour du réseau. */
export function OfflineBanner() {
  const [state, setState] = useState("online"); // online | offline | back

  useEffect(() => {
    let timer;
    let handle;
    let alive = true;
    const apply = (connected) => {
      clearTimeout(timer);
      setState((prev) => {
        if (!connected) return "offline";
        if (prev === "offline") {
          refreshAll();
          timer = setTimeout(() => setState("online"), 2200);
          return "back";
        }
        return prev;
      });
    };

    if (isNative()) {
      import("@capacitor/network").then(async ({ Network }) => {
        const s = await Network.getStatus().catch(() => null);
        if (s && alive) apply(s.connected);
        const h = await Network.addListener("networkStatusChange", (st) => apply(st.connected));
        if (alive) handle = h;
        else h.remove();
      });
    } else if (!navigator.onLine) {
      apply(false);
    }
    const on = () => apply(true);
    const off = () => apply(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      alive = false;
      clearTimeout(timer);
      handle?.remove();
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  if (state === "online") return null;
  const offline = state === "offline";
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))]" role="status" aria-live="polite">
      <div
        className={`toast-in flex items-center gap-2 rounded-full px-4 py-2 text-[0.84rem] font-semibold text-white shadow-[0_12px_30px_-14px_rgb(19_32_27/0.45)] ${
          offline ? "bg-ink-900" : "bg-brand-700"
        }`}
      >
        {offline ? <WifiOff className="size-4" aria-hidden="true" /> : <Wifi className="size-4" aria-hidden="true" />}
        {offline ? "Pas de connexion internet" : "De nouveau en ligne"}
      </div>
    </div>
  );
}

const THRESHOLD = 72;
const MAX = 110;

/** Tirer vers le bas en haut de l'écran pour actualiser (écrans tactiles, hors bureau). */
export function PullToRefresh() {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const start = useRef(null);
  const armed = useRef(false);
  const pullRef = useRef(0);
  const busyRef = useRef(false);

  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return undefined;

    const blocked = (target) =>
      window.innerWidth >= 1024 ||
      document.querySelector('[role="dialog"]') ||
      document.body.classList.contains("keyboard-open") ||
      target?.closest?.("input, textarea, select, [data-no-ptr]");

    // Un conteneur défilant interne déjà descendu garde la main.
    const innerScrolled = (target) => {
      for (let el = target; el && el !== document.body; el = el.parentElement) {
        if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight) return true;
      }
      return false;
    };

    const set = (d) => {
      pullRef.current = d;
      setPull(d);
    };

    const onStart = (e) => {
      if (busyRef.current || e.touches.length !== 1 || window.scrollY > 0 || blocked(e.target) || innerScrolled(e.target)) {
        start.current = null;
        return;
      }
      start.current = e.touches[0].clientY;
      armed.current = false;
      setDragging(true);
    };
    const onMove = (e) => {
      if (start.current === null) return;
      const dy = e.touches[0].clientY - start.current;
      if (dy <= 0 || window.scrollY > 0) {
        if (pullRef.current) set(0);
        return;
      }
      const d = Math.min(MAX, dy * 0.5); // résistance
      set(d);
      if (d >= THRESHOLD && !armed.current) {
        armed.current = true;
        tap("LIGHT");
      } else if (d < THRESHOLD) armed.current = false;
    };
    const onEnd = async () => {
      if (start.current === null) return;
      start.current = null;
      setDragging(false);
      if (pullRef.current < THRESHOLD) {
        set(0);
        return;
      }
      busyRef.current = true;
      setBusy(true);
      set(56);
      await Promise.all([refreshAll(), new Promise((r) => setTimeout(r, 650))]);
      busyRef.current = false;
      setBusy(false);
      set(0);
    };

    window.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
    return () => {
      window.removeEventListener("touchstart", onStart);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  if (!pull && !busy) return null;
  const progress = Math.min(1, pull / THRESHOLD);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-center lg:hidden" role={busy ? "status" : undefined}>
      <div
        className="mt-[env(safe-area-inset-top)] grid size-10 place-items-center rounded-full bg-white text-brand-700 shadow-[0_8px_24px_-10px_rgb(19_32_27/0.4)] ring-1 ring-ink-900/[0.06]"
        style={{
          transform: `translateY(${pull - 30}px)`,
          opacity: Math.max(0.15, progress),
          transition: dragging ? "none" : "transform 220ms ease, opacity 220ms ease",
        }}
      >
        <RefreshCw
          className={`size-[1.1rem] ${busy ? "animate-spin" : ""}`}
          style={busy ? undefined : { transform: `rotate(${progress * 270}deg)` }}
          aria-hidden="true"
        />
        {busy && <span className="sr-only">Actualisation…</span>}
      </div>
    </div>
  );
}
