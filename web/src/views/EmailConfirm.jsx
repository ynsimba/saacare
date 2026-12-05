"use client";

import { useEffect, useRef, useState } from "react";
import { CircleAlert, LoaderCircle, MailCheck } from "lucide-react";
import { Link, useSearchParams } from "@/lib/router";
import Seo from "../lib/Seo";
import PageHero from "../components/ui/PageHero";
import Button from "../components/ui/Button";
import { api } from "../lib/api";
import { homeForRole, useAuth } from "../lib/auth";

/** Page ouverte depuis l’e-mail de confirmation : valide le lien et propose d’en renvoyer un. */
export default function EmailConfirm() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const { user, refresh } = useAuth();
  const [state, setState] = useState(token ? "loading" : "invalid");
  const [message, setMessage] = useState("");
  const [resent, setResent] = useState("");
  const [sending, setSending] = useState(false);
  const done = useRef(false);

  useEffect(() => {
    if (!token || done.current) return;
    done.current = true;
    api
      .verifyEmail(token)
      .then((res) => {
        setMessage(res.email ? `L’adresse ${res.email} est confirmée.` : res.message);
        setState("ok");
        refresh?.();
      })
      .catch((err) => {
        setMessage(err.message || "Ce lien de confirmation est invalide ou a expiré.");
        setState("error");
      });
  }, [token, refresh]);

  const resend = async () => {
    setSending(true);
    try {
      const res = await api.resendEmailVerification();
      setResent(res.message);
    } catch (err) {
      setResent(err.message || "Envoi impossible pour le moment.");
    } finally {
      setSending(false);
    }
  };

  const Icon = state === "ok" ? MailCheck : state === "loading" ? LoaderCircle : CircleAlert;

  return (
    <>
      <Seo title="Confirmation de l’adresse e-mail" description="Confirmez votre adresse e-mail SaaCare." path="/email/confirmer" noindex />
      <PageHero
        eyebrow="Espace membre"
        title="Confirmation de l’e-mail"
        subtitle="Une adresse confirmée protège votre compte et vous garantit de recevoir nos messages."
        breadcrumb={[{ label: "Accueil", to: "/" }, { label: "Confirmation de l’e-mail" }]}
        compact
      />
      <section className="bg-paper-100 py-10 sm:py-16">
        <div className="mx-auto max-w-md px-4 sm:px-6">
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-ink-900/8 bg-white p-6 text-center sm:p-8" aria-live="polite">
            <span
              className={`grid size-14 place-items-center rounded-full ${
                state === "ok" ? "bg-teal-50 text-teal-700" : state === "loading" ? "bg-paper-200 text-ink-900/60" : "bg-coral-100 text-coral-800"
              }`}
            >
              <Icon className={`size-7 ${state === "loading" ? "animate-spin" : ""}`} aria-hidden="true" />
            </span>
            <h2 className="text-xl font-bold">
              {state === "ok" ? "Adresse confirmée" : state === "loading" ? "Vérification en cours…" : "Lien invalide ou expiré"}
            </h2>
            <p className="text-sm text-ink-900/70">
              {state === "invalid" ? "Ce lien est incomplet. Utilisez le bouton reçu par e-mail ou demandez un nouveau lien." : message}
            </p>

            {state === "ok" && (
              <Button to={user ? homeForRole(user.role) : "/login"} size="lg" className="w-full">
                {user ? "Accéder à mon espace" : "Se connecter"}
              </Button>
            )}

            {(state === "error" || state === "invalid") &&
              (user ? (
                <>
                  <Button type="button" size="lg" className="w-full" disabled={sending} onClick={resend}>
                    {sending ? "Envoi…" : "Recevoir un nouveau lien"}
                  </Button>
                  {resent && <p className="text-sm text-ink-900/70">{resent}</p>}
                </>
              ) : (
                <p className="text-sm text-ink-900/70">
                  <Link to="/login" className="font-semibold text-teal-700 hover:underline">
                    Connectez-vous
                  </Link>{" "}
                  pour recevoir un nouveau lien de confirmation.
                </p>
              ))}
          </div>
        </div>
      </section>
    </>
  );
}
