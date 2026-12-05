"use client";

import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { api } from "../../lib/api";

const VALID_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESEND_SECONDS = 60;

/**
 * Confirmation de l'adresse à l'inscription : envoie un code à 6 chiffres (no-reply)
 * et le fait saisir. `value` = { email, challenge, code } ; la valeur est remise à zéro
 * si l'adresse change après l'envoi.
 */
export default function EmailCodeField({ email, value, onChange }) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const address = String(email || "").trim().toLowerCase();
  const sent = Boolean(value?.challenge) && value?.email === address;

  // Nouvelle adresse : l'ancien code ne vaut plus.
  useEffect(() => {
    if (value?.challenge && value.email !== address) {
      onChange({ email: "", challenge: "", code: "" });
      setInfo("");
    }
  }, [address, value?.challenge, value?.email, onChange]);

  useEffect(() => {
    if (!cooldown) return undefined;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setError("");
    if (!VALID_EMAIL.test(address)) {
      setError("Indiquez d’abord une adresse e-mail valide.");
      return;
    }
    setSending(true);
    try {
      const res = await api.registerCode(address);
      onChange({ email: address, challenge: res.challenge, code: "" });
      setInfo(`Code envoyé à ${address}. Il est valable ${res.expiresInMinutes} minutes : pensez à vérifier les indésirables.`);
      setCooldown(RESEND_SECONDS);
    } catch (err) {
      setError(err.message || "Envoi du code impossible.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-teal-600/15 bg-teal-50/50 p-4">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-teal-700">
          <MailCheck className="size-[1.1rem]" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink-900">Confirmez votre adresse e-mail</p>
          <p className="mt-0.5 text-xs text-ink-900/60">
            {sent ? info : "Nous envoyons un code à 6 chiffres à votre adresse pour vérifier qu’elle vous appartient."}
          </p>
        </div>
      </div>

      {sent ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <label htmlFor="email-code" className="sr-only">
            Code de confirmation reçu par e-mail
          </label>
          <input
            id="email-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="123456"
            value={value.code}
            onChange={(e) => onChange({ ...value, code: e.target.value.replace(/[^\d]/g, "").slice(0, 6) })}
            className="h-12 w-40 rounded-xl border border-ink-900/15 bg-white px-3 text-center font-mono text-xl font-bold tracking-[0.35em] text-ink-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
            aria-describedby="email-code-help"
          />
          <button
            type="button"
            onClick={send}
            disabled={sending || cooldown > 0}
            className="text-sm font-semibold text-teal-700 hover:underline disabled:cursor-not-allowed disabled:text-ink-900/40 disabled:no-underline"
          >
            {sending ? "Envoi…" : cooldown > 0 ? `Renvoyer le code (${cooldown} s)` : "Renvoyer le code"}
          </button>
          <p id="email-code-help" className="w-full text-xs text-ink-900/55">
            {value.code.length === 6 ? "Code saisi : il sera vérifié à la création du compte." : "Saisissez les 6 chiffres reçus."}
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={send}
          disabled={sending}
          className="mt-3 inline-flex h-10 items-center rounded-full bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {sending ? "Envoi du code…" : "Recevoir le code"}
        </button>
      )}

      {error && (
        <p className="mt-2 text-sm text-coral-800" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
