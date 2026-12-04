"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, setData, error, loading, reload };
}
