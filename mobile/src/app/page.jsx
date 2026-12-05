"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Splash } from "@/components/Guard";
import { homeFor, useSession } from "@/lib/session";
import { hasOnboarded } from "@/lib/onboarding";

export default function Index() {
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    if (user) {
      router.replace(homeFor(user));
      return;
    }
    // Premier lancement : écrans de bienvenue, ensuite directement la connexion.
    hasOnboarded().then((seen) => router.replace(seen ? "/login/" : "/bienvenue/"));
  }, [ready, user, router]);
  return <Splash />;
}
