"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "@/lib/router";
import Seo from "../lib/Seo";
import PageHero from "../components/ui/PageHero";
import Field from "../components/ui/Field";
import Button from "../components/ui/Button";
import { api } from "../lib/api";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";
  const email = params.get("email") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      await api.resetPassword({ email, token, password, confirmPassword });
      navigate("/login", { replace: true });
    } catch (err) {
      setError(err.message || "Réinitialisation impossible.");
    } finally {
      setSending(false);
    }
  };

  const invalidLink = !token || !email;

  return (
    <>
      <Seo title="Nouveau mot de passe" description="Choisissez un nouveau mot de passe SaaCare." path="/mot-de-passe/reinitialiser" noindex />
      <PageHero
        eyebrow="Espace membre"
        title="Nouveau mot de passe"
        subtitle={email ? `Compte : ${email}` : "Choisissez un nouveau mot de passe."}
        breadcrumb={[{ label: "Accueil", to: "/" }, { label: "Connexion", to: "/login" }, { label: "Nouveau mot de passe" }]}
        compact
      />
      <section className="bg-paper-100 py-10 sm:py-16">
        <div className="mx-auto max-w-md px-4 sm:px-6">
          <div className="rounded-2xl border border-ink-900/8 bg-white p-5 sm:p-8">
            {invalidLink ? (
              <p className="text-sm text-ink-900/70">
                Ce lien est incomplet.{" "}
                <Link to="/mot-de-passe/oublie" className="font-semibold text-teal-700 hover:underline">
                  Faites une nouvelle demande
                </Link>
                .
              </p>
            ) : (
              <form onSubmit={onSubmit} className="flex flex-col gap-4">
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-teal-50 text-teal-700">
                  <KeyRound className="size-6" aria-hidden="true" />
                </span>
                <Field id="reset-password" label="Nouveau mot de passe" type="password" autoComplete="new-password" required hint="Au moins 8 caractères" value={password} onChange={(e) => setPassword(e.target.value)} />
                <Field id="reset-confirm" label="Confirmer le mot de passe" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
                {error && (
                  <p className="rounded-lg border border-coral-500/30 bg-coral-100/60 px-3 py-2 text-sm text-coral-800" role="alert">
                    {error}
                  </p>
                )}
                <Button type="submit" size="lg" className="w-full" disabled={sending}>
                  {sending ? "Enregistrement…" : "Enregistrer le mot de passe"}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
