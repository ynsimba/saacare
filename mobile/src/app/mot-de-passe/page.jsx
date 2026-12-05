"use client";

import { useState } from "react";
import { ArrowLeft, Mail, MailCheck, Send } from "lucide-react";
import Link from "next/link";
import { Alert, Button, LightAuthShell, SoftField } from "@/components/ui";
import { api } from "@/lib/api";
import { tap } from "@/lib/native";

export default function Forgot() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await api.forgotPassword(email.trim());
      setDone(res.message || "Si un compte existe, un lien vous a été envoyé.");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <LightAuthShell back="/login/" title="Vérifiez vos e-mails">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col items-center gap-4 rounded-[1.8rem] bg-white px-6 pb-6 pt-7 text-center shadow-[0_1px_2px_rgb(19_32_27/0.05)] ring-1 ring-ink-900/[0.06]">
            <span className="relative grid size-20 place-items-center" aria-hidden="true">
              <span className="absolute inset-0 rounded-full bg-leaf-100" />
              <span className="hero-bg relative grid size-12 place-items-center rounded-full text-white">
                <MailCheck className="icon-beat size-6" />
              </span>
            </span>
            <p className="text-[0.95rem] leading-relaxed text-ink-900" role="status">
              {done}
            </p>
            <p className="text-[0.85rem] text-ink-600">Le lien peut mettre quelques minutes à arriver ; pensez à vérifier les indésirables.</p>
          </div>
          <Link
            href="/login/"
            onClick={() => tap()}
            className="group btn-primary pressable mt-2 flex h-14 items-center justify-center gap-2.5 rounded-full font-semibold text-white shadow-[0_16px_30px_-14px_rgb(15_107_78/0.75)]"
          >
            <ArrowLeft className="size-5" strokeWidth={2.4} aria-hidden="true" />
            Retour à la connexion
          </Link>
        </div>
      </LightAuthShell>
    );
  }

  return (
    <LightAuthShell
      back="/login/"
      title="Mot de passe oublié"
      subtitle="Indiquez votre adresse e-mail : nous vous envoyons un lien pour choisir un nouveau mot de passe."
      footer={
        <p className="text-center text-[0.95rem] text-ink-600">
          Vous vous en souvenez ?{" "}
          <Link href="/login/" onClick={() => tap()} className="font-bold text-brand-700 underline decoration-brand-700/30 decoration-2 underline-offset-4">
            Se connecter
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <SoftField label="Adresse e-mail" icon={Mail} type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <Alert>{error}</Alert>
        <Button type="submit" variant="solid" loading={loading} icon={Send} iconAnim="icon-fly" className="mt-2">
          Recevoir le lien
        </Button>
      </form>
    </LightAuthShell>
  );
}
