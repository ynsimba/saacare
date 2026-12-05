"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { REFRESH_EVENT } from "./native";

/** Charge une ressource, expose { data, error, loading, reload } et recharge au retour au premier plan. */
export function useLoad(fetcher, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const ref = useRef(fetcher);
  ref.current = fetcher;

  const reload = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    try {
      const res = await ref.current();
      setData(res);
      setError("");
      return res;
    } catch (err) {
      setError(err.message || "Chargement impossible.");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
    const onVisible = () => document.visibilityState === "visible" && reload({ silent: true });
    // Tirer-pour-actualiser / retour du réseau : rechargement discret, attendu par l'indicateur.
    const onRefresh = (e) => e.detail?.waits?.push(reload({ silent: true }));
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(REFRESH_EVENT, onRefresh);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(REFRESH_EVENT, onRefresh);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, setData, error, loading, reload };
}
