"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";
import { Alert, Button, Field, Header, Screen } from "@/components/ui";
import { api } from "@/lib/api";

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

  return (
    <>
      <Header back="/login/" title="Mot de passe oublié" subtitle="Recevez un lien par e-mail pour en choisir un nouveau." narrow />
      <Screen tabbar={false} narrow>
        {done ? (
          <div className="mt-6 flex flex-col items-center gap-3 text-center">
            <span className="grid size-14 place-items-center rounded-2xl bg-teal-50 text-teal-800">
              <MailCheck className="size-6" aria-hidden="true" />
            </span>
            <p className="text-ink-900/70">{done}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-2 flex flex-col gap-4">
            <Field label="E-mail" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Alert>{error}</Alert>
            <Button type="submit" loading={loading}>
              Recevoir le lien
            </Button>
          </form>
        )}
      </Screen>
    </>
  );
}
