"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BriefcaseBusiness, ChevronRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { Alert, Button, LightAuthShell, SoftField } from "@/components/ui";
import { homeFor, useSession } from "@/lib/session";
import { SITE_URL } from "@/lib/api";
import { openExternal, success, tap } from "@/lib/native";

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
    <LightAuthShell
      title="Bon retour parmi nous"
      subtitle="Connectez-vous pour commander un service et suivre vos interventions."
      footer={
        <div className="flex flex-col gap-4">
          <p className="text-center text-[0.95rem] text-ink-600">
            Pas encore de compte ?{" "}
            <Link href="/inscription/" onClick={() => tap()} className="font-bold text-brand-700 underline decoration-brand-700/30 decoration-2 underline-offset-4">
              Créer un compte
            </Link>
          </p>
          <button
            type="button"
            onClick={() => openExternal(`${SITE_URL}/inscription/prestataire`)}
            className="group pressable flex items-center gap-3.5 rounded-2xl bg-white p-3.5 pr-4 text-left shadow-[0_1px_2px_rgb(19_32_27/0.05)] ring-1 ring-ink-900/[0.06]"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-flame-100 text-flame-500">
              <BriefcaseBusiness className="icon-wiggle size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.92rem] font-bold text-ink-900">Vous êtes un professionnel ?</span>
              <span className="block text-[0.8rem] text-ink-600">Postulez pour rejoindre SaaCare</span>
            </span>
            <ChevronRight className="icon-nudge size-5 shrink-0 text-ink-600" aria-hidden="true" />
          </button>
        </div>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-3.5">
        <SoftField label="Adresse e-mail" icon={Mail} type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <SoftField
          label="Mot de passe"
          icon={LockKeyhole}
          type={show ? "text" : "password"}
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          trailing={
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="grid size-11 place-items-center rounded-xl text-ink-600 hover:text-brand-700"
              aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          }
        />
        <div className="flex justify-end">
          <Link href="/mot-de-passe/" className="px-1 py-1 text-[0.88rem] font-semibold text-brand-700">
            Mot de passe oublié ?
          </Link>
        </div>
        <Alert>{error}</Alert>
        <Button type="submit" variant="solid" loading={loading} icon={ArrowRight} className="mt-2">
          Se connecter
        </Button>
      </form>
    </LightAuthShell>
  );
}
