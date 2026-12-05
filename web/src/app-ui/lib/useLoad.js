"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Charge une ressource, expose { data, error, loading, reload } et recharge au retour au premier plan. */
export function useLoad(fetcher, deps = []) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const ref = useRef(fetcher);
  ref.current = fetcher;
  // Numéro du dernier appel : une réponse arrivée après un appel plus récent est ignorée.
  const seq = useRef(0);

  const reload = useCallback(async ({ silent = false } = {}) => {
    const id = ++seq.current;
    if (!silent) setLoading(true);
    try {
      const res = await ref.current();
      if (id !== seq.current) return res;
      setData(res);
      setError("");
      return res;
    } catch (err) {
      if (id === seq.current) setError(err.message || "Chargement impossible.");
      return null;
    } finally {
      if (id === seq.current) setLoading(false);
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
