"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

/*
 * Droits de l'agent connecté dans SaaCare Management (GET /api/admin/acces), chargés une fois
 * par onglet. L'interface s'en sert pour masquer ce qui n'est pas permis ; le serveur, lui,
 * vérifie chaque action (aucune sécurité ne repose sur ce masquage).
 */

let cache = null;
let pending = null;
const listeners = new Set();

function load() {
  if (!pending) {
    pending = api
      .adminAccess()
      .then((res) => {
        cache = res;
        listeners.forEach((fn) => fn(res));
        return res;
      })
      .catch(() => {
        pending = null;
        return null;
      });
  }
  return pending;
}

export function useAccess() {
  const [access, setAccess] = useState(cache);
  useEffect(() => {
    listeners.add(setAccess);
    if (!cache) load();
    return () => listeners.delete(setAccess);
  }, []);
  const can = (...perms) => Boolean(access && (access.all || perms.some((p) => access.permissions.includes(p))));
  return { access, ready: Boolean(access), can };
}
