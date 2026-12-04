"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Sparkles, Star } from "lucide-react";
import { Alert, Button, Card, Field, Header, Screen, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { COMMUNES, cdf, domainOf, initials } from "@/lib/format";
import { success, tap } from "@/lib/native";

function priceLabel(t) {
  if (!t.amountMin) return "Sur devis";
  return `${t.amountMax ? "dès " : ""}${cdf(t.amountMin)} / ${t.unitLabel || t.unit}`;
}

function today(offset = 0) {
  const d = new Date(Date.now() + offset * 86400000);
  return d.toISOString().slice(0, 10);
}

function OrderForm() {
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useSession();
  const catalog = useLoad(() => api.catalog());
  const [domain, setDomain] = useState(params.get("domain") || "");
  const [tariffId, setTariffId] = useState("");
  const [form, setForm] = useState({ need: "", commune: user?.commune || "Gombe", address: user?.address || "", desiredDate: today(1), frequency: "ponctuelle" });
  const [providerId, setProviderId] = useState("");
  const [providers, setProviders] = useState([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const domains = (catalog.data?.items || []).filter((d) => d.slug !== "academy");
  const services = domains.find((d) => d.slug === domain)?.services || [];
  const tariff = services.find((t) => String(t.id) === String(tariffId));
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    setTariffId("");
    setProviderId("");
  }, [domain]);

  useEffect(() => {
    if (!domain) return;
    let stop = false;
    api
      .clientProviders(domain, form.commune)
      .then((res) => !stop && setProviders(res.items || []))
      .catch(() => !stop && setProviders([]));
    return () => {
      stop = true;
    };
  }, [domain, form.commune]);

  const topProviders = useMemo(() => [...providers].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 8), [providers]);

  const submit = async () => {
    setSending(true);
    setError("");
    try {
      const res = await api.createOrder({
        domain,
        metier: tariff?.serviceName || "",
        tariffId: tariff ? tariff.id : undefined,
        need: form.need.trim(),
        commune: form.commune,
        address: form.address.trim() || undefined,
        desiredDate: form.desiredDate || undefined,
        frequency: form.frequency,
        providerProfileId: providerId ? Number(providerId) : undefined,
      });
      success();
      router.replace(`/client/commande/?id=${res.item.id}&new=1`);
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  };

  if (catalog.loading) return <Skeleton rows={4} />;

  return (
    <div className="flex flex-col gap-7">
      <section>
        <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-ink-900/45">1 · Le service</h2>
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1">
          {domains.map((d) => {
            const meta = domainOf(d.slug, d.name);
            const DomainIcon = meta.icon;
            const on = d.slug === domain;
            return (
              <button
                key={d.slug}
                type="button"
                onClick={() => {
                  tap();
                  setDomain(d.slug);
                }}
                aria-pressed={on}
                className={`pressable flex shrink-0 items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold ${on ? "bg-teal-800 text-white" : "bg-white"}`}
              >
                <DomainIcon className="size-5" strokeWidth={2} aria-hidden="true" />
                {meta.name || d.name}
              </button>
            );
          })}
        </div>
        {domain && (
          <div className="mt-3 flex flex-col gap-2" role="radiogroup" aria-label="Prestation">
            {services.map((t) => {
              const on = String(t.id) === String(tariffId);
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    tap();
                    setTariffId(String(t.id));
                  }}
                  className={`pressable flex items-center justify-between gap-3 rounded-2xl border-2 bg-white px-4 py-3 text-left ${on ? "border-teal-700" : "border-transparent"}`}
                >
                  <span>
                    <span className="block font-bold">{t.serviceName}</span>
                    {t.description && <span className="block text-xs text-ink-900/55">{t.description}</span>}
                  </span>
                  <span className="shrink-0 text-xs font-bold text-teal-800">{priceLabel(t)}</span>
                </button>
              );
            })}
            {!services.length && <p className="text-sm text-ink-900/55">Décrivez votre besoin ci-dessous : nous vous proposons un devis.</p>}
          </div>
        )}
      </section>

      {domain && (
        <section className="flex flex-col gap-4">
          <h2 className="text-sm font-bold uppercase tracking-wide text-ink-900/45">2 · Votre besoin</h2>
          <Field
            label="Décrivez ce qu’il faut faire"
            as="textarea"
            required
            placeholder="Ex. : garde de deux enfants (3 et 6 ans) de 8 h à 17 h, repas inclus."
            value={form.need}
            onChange={set("need")}
          />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Commune" as="select" value={form.commune} onChange={set("commune")} options={COMMUNES.map((c) => ({ value: c, label: c }))} />
            <Field label="Date" type="date" min={today()} value={form.desiredDate} onChange={set("desiredDate")} />
          </div>
          <Field label="Adresse (avenue, n°, repère)" autoComplete="street-address" value={form.address} onChange={set("address")} />
          <Field
            label="Fréquence"
            as="select"
            value={form.frequency}
            onChange={set("frequency")}
            options={[
              { value: "ponctuelle", label: "Une seule fois" },
              { value: "hebdomadaire", label: "Chaque semaine" },
              { value: "mensuelle", label: "Chaque mois" },
            ]}
          />
        </section>
      )}

      {domain && (
        <section>
          <h2 className="mb-1 text-sm font-bold uppercase tracking-wide text-ink-900/45">3 · Le prestataire</h2>
          <p className="mb-3 text-sm text-ink-900/55">Choisissez un pro, ou laissez SaaCare vous attribuer le meilleur disponible.</p>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label="Prestataire">
            <ProviderOption on={!providerId} onPick={() => setProviderId("")} title="Laisser SaaCare choisir" subtitle="Recommandé · réponse rapide" icon={<Sparkles className="size-5" aria-hidden="true" />} />
            {topProviders.map((p) => (
              <ProviderOption
                key={p.id}
                on={String(providerId) === String(p.id)}
                onPick={() => setProviderId(String(p.id))}
                title={p.fullName || p.metier}
                subtitle={`${p.metier} · ${p.commune || "Kinshasa"}${p.experience ? ` · ${p.experience} ans d’exp.` : ""}`}
                rating={p.rating}
                reviews={p.reviews}
                icon={<span className="text-sm font-bold">{initials(p.fullName || p.metier)}</span>}
              />
            ))}
          </div>
        </section>
      )}

      {domain && (
        <div className="flex flex-col gap-3">
          <Alert>{error}</Alert>
          <Card className="flex items-center justify-between bg-teal-50">
            <span className="text-sm font-semibold text-teal-900">Estimation</span>
            <span className="font-extrabold text-teal-900">{tariff?.amountMin ? cdf(tariff.amountMin) : "Sur devis"}</span>
          </Card>
          <Button variant="accent" onClick={submit} loading={sending} disabled={!form.need.trim() || form.need.trim().length < 5}>
            <CheckCircle2 className="size-5" aria-hidden="true" />
            Confirmer la commande
          </Button>
          <p className="text-center text-xs text-ink-900/50">Aucun paiement maintenant : le montant est confirmé avec vous avant l’intervention.</p>
        </div>
      )}
    </div>
  );
}

function ProviderOption({ on, onPick, title, subtitle, icon, rating, reviews }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={() => {
        tap();
        onPick();
      }}
      className={`pressable flex items-center gap-3 rounded-2xl border-2 bg-white px-3 py-3 text-left ${on ? "border-teal-700" : "border-transparent"}`}
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-800">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-bold">{title}</span>
        <span className="block truncate text-xs text-ink-900/55">{subtitle}</span>
      </span>
      {rating > 0 && (
        <span className="flex shrink-0 items-center gap-1 text-xs font-bold">
          <Star className="size-3.5 fill-gold-500 text-gold-500" aria-hidden="true" />
          {Number(rating).toFixed(1)}
          {reviews ? <span className="font-normal text-ink-900/45">({reviews})</span> : null}
        </span>
      )}
    </button>
  );
}

export default function Commander() {
  return (
    <>
      <Header back="/client/" title="Commander" subtitle="Un professionnel vérifié chez vous, rapidement." narrow />
      <Screen narrow>
        <Suspense fallback={<Skeleton rows={4} />}>
          <OrderForm />
        </Suspense>
      </Screen>
    </>
  );
}
