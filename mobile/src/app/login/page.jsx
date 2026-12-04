"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { Alert, Button, Field } from "@/components/ui";
import { homeFor, useSession } from "@/lib/session";
import { SITE_URL } from "@/lib/api";
import { openExternal, success } from "@/lib/native";

export default function Login() {
  const { user, ready, signIn } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (ready && user) router.replace(homeFor(user));
  }, [ready, user, router]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const u = await signIn(email.trim(), password);
      success();
      router.replace(homeFor(u));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="hero-bg flex min-h-dvh flex-col lg:grid lg:grid-cols-2 lg:items-center lg:gap-10 lg:px-16">
      <div className="pt-safe flex flex-1 flex-col justify-end px-6 pb-8 text-white lg:flex-none lg:justify-center lg:pb-0">
        <img src="/icone-512.png" alt="" className="mb-6 size-16 rounded-2xl bg-white p-1.5 shadow-xl" />
        <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight lg:text-6xl">
          Des pros de confiance,
          <br />
          <span className="text-leaf-400">à portée de main.</span>
        </h1>
        <p className="mt-3 max-w-xs text-white/75 lg:max-w-md lg:text-lg">Commandez, suivez et notez vos prestataires. Ou gérez vos missions et vos paiements.</p>
      </div>
      <form onSubmit={submit} className="pb-safe screen-in flex flex-col gap-4 rounded-t-[2rem] bg-paper px-6 pt-7 lg:mx-auto lg:w-full lg:max-w-md lg:rounded-[2rem] lg:p-9 lg:shadow-2xl">
        <Field label="E-mail" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="relative">
          <Field
            label="Mot de passe"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute bottom-0 right-1 grid size-13 place-items-center text-ink-900/50" aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}>
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        </div>
        <Alert>{error}</Alert>
        <Button type="submit" loading={loading}>
          Se connecter
        </Button>
        <div className="flex items-center justify-between text-sm font-semibold">
          <Link href="/mot-de-passe/" className="text-brand-700">
            Mot de passe oublié ?
          </Link>
          <Link href="/inscription/" className="text-brand-700">
            Créer un compte
          </Link>
        </div>
        <button type="button" onClick={() => openExternal(`${SITE_URL}/inscription/prestataire`)} className="mb-4 text-center text-sm text-ink-600 lg:mb-0">
          Vous êtes un professionnel ? <span className="font-bold text-ink-900">Postuler sur saacare.com</span>
        </button>
      </form>
    </div>
  );
}
