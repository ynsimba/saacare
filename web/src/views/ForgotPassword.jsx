"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Link } from "@/lib/router";
import Seo from "../lib/Seo";
import PageHero from "../components/ui/PageHero";
import Field from "../components/ui/Field";
import Button from "../components/ui/Button";
import { api } from "../lib/api";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      const res = await api.forgotPassword({ email: email.trim() });
      setDone(res.message);
    } catch (err) {
      setError(err.message || "Impossible d’envoyer le lien pour le moment.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <Seo title="Mot de passe oublié" description="Recevez un lien pour choisir un nouveau mot de passe SaaCare." path="/mot-de-passe/oublie" noindex />
      <PageHero
        eyebrow="Espace membre"
        title="Mot de passe oublié"
        subtitle="Indiquez l’e-mail de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe."
        breadcrumb={[{ label: "Accueil", to: "/" }, { label: "Connexion", to: "/login" }, { label: "Mot de passe oublié" }]}
        compact
      />
      <section className="bg-paper-100 py-10 sm:py-16">
        <div className="mx-auto max-w-md px-4 sm:px-6">
          <div className="rounded-2xl border border-ink-900/8 bg-white p-5 sm:p-8">
            {done ? (
              <div className="flex flex-col items-center gap-3 text-center" role="status">
                <span className="grid size-12 place-items-center rounded-full bg-teal-50 text-teal-700">
                  <MailCheck className="size-6" aria-hidden="true" />
                </span>
                <p className="text-sm text-ink-900/75">{done}</p>
                <Link to="/login" className="text-sm font-semibold text-teal-700 hover:underline">
                  Retour à la connexion
                </Link>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="flex flex-col gap-4">
                <Field id="forgot-email" label="E-mail" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                {error && (
                  <p className="rounded-lg border border-coral-500/30 bg-coral-100/60 px-3 py-2 text-sm text-coral-800" role="alert">
                    {error}
                  </p>
                )}
                <Button type="submit" size="lg" className="w-full" disabled={sending}>
                  {sending ? "Envoi…" : "Recevoir le lien"}
                </Button>
                <Link to="/login" className="text-center text-sm font-medium text-teal-700 hover:underline">
                  Retour à la connexion
                </Link>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
