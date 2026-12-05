"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, MailCheck, MapPin, RotateCw, UserRound } from "lucide-react";
import { Alert, Button, LightAuthShell, PhoneField, PickerField, SoftField } from "@/components/ui";
import { countryByIso } from "@/lib/dialCodes";
import { useSession } from "@/lib/session";
import { api } from "@/lib/api";
import { COMMUNES } from "@/lib/format";
import { success, tap } from "@/lib/native";

const RESEND_SECONDS = 60;

export default function Register() {
  const { signUp } = useSession();
  const router = useRouter();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", dialCountry: "CD", commune: "Gombe", password: "", confirmPassword: "" });
  // Étape 2 : code à 6 chiffres envoyé par e-mail pour confirmer l'adresse.
  const [verify, setVerify] = useState(null); // { email, challenge, minutes }
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    if (!cooldown) return undefined;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const sendCode = async () => {
    const email = form.email.trim().toLowerCase();
    const res = await api.registerCode(email);
    setVerify({ email, challenge: res.challenge, minutes: res.expiresInMinutes });
    setCode("");
    setCooldown(RESEND_SECONDS);
  };

  const requestCode = async (e) => {
    e.preventDefault();
    if (form.password.length < 8) {
      setError("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await sendCode();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    setError("");
    try {
      await sendCode();
    } catch (err) {
      setError(err.message);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    if (code.length !== 6) {
      setError("Saisissez le code à 6 chiffres reçu par e-mail.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      // Numéro complet au format international : « +243 812345678 ».
      const { dialCountry, phone, ...rest } = form;
      const local = phone.replace(/\D/g, "").replace(/^0+/, "");
      const fullPhone = local ? `${countryByIso(dialCountry).dial} ${local}` : "";
      await signUp({ ...rest, phone: fullPhone, email: verify.email, emailChallenge: verify.challenge, emailCode: code });
      success();
      router.replace("/client/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (verify) {
    return (
      <LightAuthShell
        title="Confirmez votre e-mail"
        footer={
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={resend}
              disabled={cooldown > 0}
              className="pressable inline-flex h-12 items-center gap-2 rounded-full bg-white px-6 text-[0.95rem] font-semibold text-brand-700 ring-1 ring-ink-900/[0.08] disabled:text-ink-600 disabled:opacity-70"
            >
              <RotateCw className={`size-4 ${cooldown > 0 ? "" : "icon-beat"}`} aria-hidden="true" />
              {cooldown > 0 ? `Renvoyer dans ${cooldown} s` : "Renvoyer le code"}
            </button>
            <button
              type="button"
              onClick={() => {
                setVerify(null);
                setError("");
              }}
              className="px-2 py-2 text-sm font-semibold text-ink-600"
            >
              Modifier mes informations
            </button>
          </div>
        }
      >
        <form onSubmit={create} className="flex flex-col gap-4">
          <p className="flex items-start gap-3.5 rounded-2xl bg-leaf-100/70 p-4 text-[0.92rem] leading-relaxed text-ink-900">
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-brand-700">
              <MailCheck className="icon-beat size-5" aria-hidden="true" />
            </span>
            <span>
              Code à 6 chiffres envoyé à <strong className="break-all text-brand-900">{verify.email}</strong>. Valable {verify.minutes} minutes ; pensez à vérifier les
              indésirables.
            </span>
          </p>
          <SoftField
            label="Code de confirmation"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
            inputClassName="font-mono text-[1.5rem] tracking-[0.45em] tabular-nums"
          />
          <Alert>{error}</Alert>
          <Button type="submit" variant="solid" loading={loading} icon={Check} iconAnim="icon-draw" className="mt-2">
            Créer mon compte
          </Button>
        </form>
      </LightAuthShell>
    );
  }

  return (
    <LightAuthShell
      back="/login/"
      title="Créer un compte"
      subtitle="Quelques informations, puis un code par e-mail pour confirmer votre adresse."
      footer={
        <p className="text-center text-[0.95rem] text-ink-600">
          Déjà inscrit ?{" "}
          <Link href="/login/" onClick={() => tap()} className="font-bold text-brand-700 underline decoration-brand-700/30 decoration-2 underline-offset-4">
            Se connecter
          </Link>
        </p>
      }
    >
      <form onSubmit={requestCode} className="flex flex-col gap-3.5">
        <SoftField label="Nom complet" icon={UserRound} autoComplete="name" required value={form.fullName} onChange={set("fullName")} />
        <SoftField label="Adresse e-mail" icon={Mail} type="email" inputMode="email" autoComplete="email" required value={form.email} onChange={set("email")} />
        <PhoneField
          tone="light"
          label="Téléphone"
          country={form.dialCountry}
          onCountryChange={(iso) => setForm((f) => ({ ...f, dialCountry: iso }))}
          value={form.phone}
          onChange={(phone) => setForm((f) => ({ ...f, phone }))}
        />
        <PickerField label="Commune" title="Votre commune" searchPlaceholder="Rechercher une commune" icon={MapPin} value={form.commune} onChange={set("commune")} options={COMMUNES.map((c) => ({ value: c, label: c }))} />
        <SoftField
          label="Mot de passe (8 caractères min.)"
          icon={LockKeyhole}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          value={form.password}
          onChange={set("password")}
          trailing={
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="grid size-11 place-items-center rounded-xl text-ink-600 hover:text-brand-700"
              aria-label={show ? "Masquer les mots de passe" : "Afficher les mots de passe"}
            >
              {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          }
        />
        <SoftField
          label="Confirmer le mot de passe"
          icon={LockKeyhole}
          type={show ? "text" : "password"}
          autoComplete="new-password"
          required
          value={form.confirmPassword}
          onChange={set("confirmPassword")}
        />
        <Alert>{error}</Alert>
        <Button type="submit" variant="solid" loading={loading} icon={ArrowRight} className="mt-3">
          Continuer
        </Button>
        <p className="px-2 text-center text-xs leading-relaxed text-ink-600">En créant un compte, vous acceptez les conditions d’utilisation de SaaCare.</p>
      </form>
    </LightAuthShell>
  );
}
