"use client";

import { useState } from "react";
import { api } from "./api";
import { success } from "./native";

/** Actions communes sur une mission (accepter / refuser / terminer). */
export function useMissionActions(onDone) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");

  const run = async (id, fn, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return null;
    setBusy(id);
    setError("");
    try {
      const res = await fn();
      success();
      await onDone?.(res);
      return res;
    } catch (err) {
      setError(err.message);
      return null;
    } finally {
      setBusy(null);
    }
  };

  return {
    busy,
    error,
    accept: (id) => run(id, () => api.acceptMission(id)),
    refuse: (id) => run(id, () => api.refuseMission(id), "Refuser cette course ? Elle sera proposée à un autre prestataire."),
    complete: (id) =>
      run(id, () => api.completeMission(id), "Confirmer que la mission est terminée ? Le client sera invité à vous noter et votre versement sera programmé."),
  };
}
