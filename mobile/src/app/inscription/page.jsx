"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Field, Header, Screen } from "@/components/ui";
import { useSession } from "@/lib/session";
import { COMMUNES } from "@/lib/format";
import { success } from "@/lib/native";

export default function Register() {
  const { signUp } = useSession();
  const router = useRouter();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", commune: "Gombe", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirmPassword) {
      setError("Les mots de passe ne correspondent pas.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await signUp({ ...form, email: form.email.trim() });
      success();
      router.replace("/client/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Header back="/login/" title="Créer un compte" subtitle="Gratuit. Commandez votre premier service en 2 minutes." narrow />
      <Screen tabbar={false} narrow>
        <form onSubmit={submit} className="mt-2 flex flex-col gap-4">
          <Field label="Nom complet" autoComplete="name" required value={form.fullName} onChange={set("fullName")} />
          <Field label="E-mail" type="email" inputMode="email" autoComplete="email" required value={form.email} onChange={set("email")} />
          <Field label="Téléphone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+243 …" value={form.phone} onChange={set("phone")} />
          <Field label="Commune" as="select" value={form.commune} onChange={set("commune")} options={COMMUNES.map((c) => ({ value: c, label: c }))} />
          <Field label="Mot de passe" type="password" autoComplete="new-password" required hint="Au moins 8 caractères" value={form.password} onChange={set("password")} />
          <Field label="Confirmer le mot de passe" type="password" autoComplete="new-password" required value={form.confirmPassword} onChange={set("confirmPassword")} />
          <Alert>{error}</Alert>
          <Button type="submit" loading={loading}>
            Créer mon compte
          </Button>
          <p className="text-center text-xs text-ink-900/50">En créant un compte, vous acceptez les conditions d’utilisation de SaaCare.</p>
        </form>
      </Screen>
    </>
  );
}
