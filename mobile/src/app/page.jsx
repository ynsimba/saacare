"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Splash } from "@/components/Guard";
import { homeFor, useSession } from "@/lib/session";

export default function Index() {
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready) router.replace(user ? homeFor(user) : "/login/");
  }, [ready, user, router]);
  return <Splash />;
}
