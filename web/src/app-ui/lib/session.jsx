"use client";

import { useCallback } from "react";
import { useAuth } from "@/lib/auth";

/** Même interface que la session de l'application mobile, branchée sur l'authentification du site. */
export function useSession() {
  const { user, loading, logout } = useAuth();
  const signOut = useCallback(async () => {
    await logout();
    window.location.assign("/login");
  }, [logout]);
  return { user, ready: !loading, signOut };
}
