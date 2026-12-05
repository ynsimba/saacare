"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, loadToken, saveToken, SESSION_EXPIRED } from "./api";
import { detachPush } from "./push";

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    const res = await api.me();
    setUser(res.user ?? res);
    return res.user ?? res;
  }, []);

  useEffect(() => {
    (async () => {
      try {
        if (await loadToken()) {
          try {
            await refresh();
          } catch (err) {
            // Coupure réseau ou serveur lent : on réessaie une fois avant d'abandonner.
            if (err?.status === 401) throw err;
            await new Promise((r) => setTimeout(r, 1200));
            await refresh();
          }
        }
      } catch (err) {
        // Seul un refus du serveur (session expirée) efface la session ; un échec réseau la conserve.
        if (err?.status === 401) await saveToken(null);
      } finally {
        setReady(true);
      }
    })();
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED, onExpired);
  }, [refresh]);

  const signIn = useCallback(async (email, password) => {
    const res = await api.login({ email, password });
    if (!["client", "prestataire", "admin"].includes(res.user?.role)) {
      throw new Error("Ce compte ne peut pas se connecter à l’application.");
    }
    await saveToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const signUp = useCallback(async (body) => {
    const res = await api.register({ ...body, role: "client" });
    await saveToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const signOut = useCallback(async () => {
    await detachPush(user?.role); // cet appareil ne reçoit plus les alertes du compte
    try {
      await api.logout();
    } catch {
      /* jeton déjà invalide */
    }
    await saveToken(null);
    setUser(null);
  }, [user?.role]);

  const value = useMemo(() => ({ user, ready, signIn, signUp, signOut, refresh, setUser }), [user, ready, signIn, signUp, signOut, refresh]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);

export const homeFor = (user) => (user?.role === "prestataire" ? "/pro/" : user?.role === "admin" ? "/admin/" : "/client/");
