"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Check, Flag, Heart, Mail, MapPin, Navigation, Phone, Repeat, Star, UserRound, Wallet } from "lucide-react";
import { Alert, Badge, Button, Dot, Header, PickerField, Screen, Sheet, Skeleton, SoftField, Stars } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { domainOf, initials, ORDER_STATUS, PAYOUT_STATUS, cdf, longDate, timeAgo } from "@/lib/format";
import { success } from "@/lib/native";

const STATUS_OPTIONS = Object.entries(ORDER_STATUS).map(([value, v]) => ({ value, label: v.label }));
const STEPS = ["Commande reçue", "Prestataire proposé", "Confirmée", "En cours", "Terminée"];
const stepOf = (s) => ({ nouvelle: 0, proposee: 1, confirmee: 2, programmee: 2, en_cours: 3, terminee: 4 })[s] ?? 0;
const TRIP_LABEL = { en_route: "Le prestataire est en route", arrive: "Le prestataire est arrivé", termine: "Trajet terminé", annule: "Trajet annulé" };
const FREQ = { ponctuelle: "Une seule fois", hebdomadaire: "Chaque semaine", mensuelle: "Chaque mois" };

function SectionTitle({ children }) {
  return <h2 className="-mb-1 mt-2 px-1 text-[1.05rem] font-bold text-brand-900">{children}</h2>;
}

function Line({ icon, children }) {
  return (
    <div className="flex items-center gap-3 text-[0.9rem]">
      <Dot icon={icon} size="size-9" tone="bg-leaf-100 text-brand-700" />
      <span className="min-w-0 break-words text-ink-900">{children}</span>
    </div>
  );
}

function AdminOrderDetail() {
  const id = useSearchParams().get("id");
  const { data, setData, error, loading } = useLoad(() => api.adminOrder(id), [id]);
  const o = data?.item;
  const [form, setForm] = useState({ amount: "", providerAmount: "", status: "" });
  const [assignOpen, setAssignOpen] = useState(false);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState({ ok: "", error: "" });

  useEffect(() => {
    if (o) setForm({ amount: o.amount ? String(o.amount) : "", providerAmount: o.providerAmount != null ? String(o.providerAmount) : "", status: o.status });
  }, [o?.id, o?.amount, o?.providerAmount, o?.status]);

  const run = async (key, fn, ok) => {
    setBusy(key);
    setMsg({ ok: "", error: "" });
    try {
      const res = await fn();
      if (res?.item) setData({ item: res.item });
      success();
      setMsg({ ok, error: "" });
      return true;
    } catch (err) {
      setMsg({ ok: "", error: err.message });
      return false;
    } finally {
      setBusy("");
    }
  };

  if (loading) return <Skeleton rows={4} />;
  if (error || !o) return <Alert>{error || "Commande introuvable."}</Alert>;

  const d = domainOf(o.domain, o.domain);
  const DomainIcon = d.icon;
  const st = o.status === "proposee" ? { label: "Attend le prestataire", tone: "bg-flame-500 text-white" } : ORDER_STATUS[o.status] || { label: o.status };
  const preferred = o.clientPreferredProviders || [];
  const candidates = [...preferred, ...(o.suggestedProviders || []).filter((s) => !preferred.some((p) => p.id === s.id))];
  const step = stepOf(o.status);
  const formMargin = form.amount !== "" && form.providerAmount !== "" ? Number(form.amount) - Number(form.providerAmount) : null;

  const save = () => {
    const body = {};
    const amount = form.amount === "" ? undefined : Number(form.amount);
    if (amount !== undefined && amount !== o.amount) body.amount = amount;
    const providerAmount = form.providerAmount === "" ? undefined : Number(form.providerAmount);
    if (providerAmount !== undefined && providerAmount !== o.providerAmount) body.providerAmount = providerAmount;
    if (form.status && form.status !== o.status) body.status = form.status;
    if (!Object.keys(body).length) return setMsg({ ok: "Aucune modification.", error: "" });
    if (body.status === "annulee" && !window.confirm("Annuler cette commande ? Le client sera prévenu.")) return;
    run("save", () => api.patchAdminOrder(o.id, body), "Commande mise à jour.");
  };

  const assign = async (providerProfileId) => {
    const amount = form.amount === "" ? undefined : Number(form.amount);
    const providerAmount = form.providerAmount === "" ? undefined : Number(form.providerAmount);
    const ok = await run(
      `assign-${providerProfileId}`,
      () => api.assignOrder(o.id, { providerProfileId, ...(amount ? { amount } : {}), ...(providerAmount ? { providerAmount } : {}) }),
      "Proposition envoyée au prestataire.",
    );
    if (ok) setAssignOpen(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <Alert tone="info">{msg.ok}</Alert>
      <Alert>{assignOpen ? "" : msg.error}</Alert>

      {/* Bureau : informations à gauche, gestion à droite (colonne fixe au défilement). */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4">

      {/* Résumé : service, statut et chiffres clés. */}
      <section className="hero-shell rounded-[2rem] p-5 text-white">
        <div className="flex items-center gap-3.5">
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/20">
            <DomainIcon className="size-6" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[1.2rem] font-bold leading-tight">{o.metier || d.name}</h2>
            <p className="mt-0.5 truncate text-[0.8rem] text-white/70">
              {o.reference}
              {o.createdAt ? `, reçue ${timeAgo(o.createdAt)}` : ""}
            </p>
          </div>
          <Badge tone={o.status === "proposee" ? st.tone : "bg-white/15 text-white ring-1 ring-white/25"}>{st.label}</Badge>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-white/15 pt-4">
          {[
            ["Prix client", o.amount ? cdf(o.amount) : "À fixer"],
            ["Prestataire", o.providerAmount != null ? cdf(o.providerAmount) : "À fixer"],
            ["Marge", o.margin != null ? cdf(o.margin) : "–"],
          ].map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col-reverse rounded-2xl bg-white/[0.07] p-2.5 ring-1 ring-white/10">
              <dt className="text-[0.68rem] text-white/70">{k}</dt>
              <dd className="truncate text-[0.95rem] font-bold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Suivi */}
      {o.status !== "annulee" ? (
        <section aria-label="Suivi" className="rounded-[2rem] bg-white p-5 shadow-card">
          <ol className="relative flex flex-col gap-4">
            <span className="absolute bottom-3 left-[0.9rem] top-3 w-0.5 rounded-full bg-ink-900/[0.07]" aria-hidden="true" />
            <span
              className="hero-bg absolute left-[0.9rem] top-3 w-0.5 rounded-full transition-[height] duration-1000"
              style={{ height: `calc((100% - 1.5rem) * ${Math.min(step, 4) / 4})` }}
              aria-hidden="true"
            />
            {STEPS.map((label, i) => {
              const done = i < step || o.status === "terminee";
              const current = i === step && o.status !== "terminee";
              return (
                <li key={label} className="relative flex items-center gap-3.5" aria-current={current ? "step" : undefined}>
                  <span
                    className={`grid size-[1.95rem] shrink-0 place-items-center rounded-full ${
                      done ? "bg-brand-700 text-white" : current ? "bg-leaf-500 text-white ring-[6px] ring-leaf-500/20" : "border-2 border-ink-900/10 bg-white"
                    }`}
                  >
                    {done && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
                    {current && <span className="size-2.5 rounded-full bg-white" aria-hidden="true" />}
                  </span>
                  <span className={`text-[0.92rem] ${done || current ? "font-semibold text-ink-900" : "text-ink-900/55"}`}>{label}</span>
                </li>
              );
            })}
          </ol>
          {o.trip && (
            <p className="mt-4 flex items-center gap-2.5 rounded-2xl bg-leaf-100 p-3 text-[0.86rem] font-semibold text-brand-800">
              <Navigation className="size-4 shrink-0" aria-hidden="true" />
              {TRIP_LABEL[o.trip.status] || "Trajet en cours"}
              {o.trip.startedAt ? <span className="font-normal text-ink-600">, parti {timeAgo(o.trip.startedAt)}</span> : null}
            </p>
          )}
        </section>
      ) : (
        <p className="flex items-center gap-2.5 rounded-2xl bg-coral-100 p-4 text-[0.9rem] font-semibold text-coral-800">
          <Flag className="size-4" aria-hidden="true" />
          Commande annulée.
        </p>
      )}

      {/* Prestataire */}
      <SectionTitle>Prestataire</SectionTitle>
      <section className="rounded-[2rem] bg-white p-4 shadow-card">
        {o.provider ? (
          <div className="flex items-center gap-3.5">
            <span className="hero-shell grid size-12 shrink-0 place-items-center rounded-full font-bold text-white" aria-hidden="true">
              {initials(o.provider.fullName || "")}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold text-brand-900">{o.provider.fullName}</p>
              <p className="flex items-center gap-1.5 text-[0.8rem] text-ink-600">
                <span className="truncate">{o.provider.metier}</span>
                {o.provider.rating > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-ink-900">
                    <Star className="size-3.5 fill-sun-400 text-sun-400" aria-hidden="true" />
                    {Number(o.provider.rating).toFixed(1)}
                  </span>
                )}
              </p>
            </div>
            {o.provider.phone && (
              <a href={`tel:${o.provider.phone}`} className="pressable grid size-11 shrink-0 place-items-center rounded-full bg-brand-700 text-white" aria-label="Appeler le prestataire">
                <Phone className="size-5" aria-hidden="true" />
              </a>
            )}
          </div>
        ) : (
          <p className="rounded-2xl bg-flame-100 p-3 text-[0.88rem] font-semibold text-flame-500">Aucun prestataire assigné.</p>
        )}
        {o.status === "proposee" && o.provider && (
          <p className="mt-3 flex items-center gap-1.5 border-t border-ink-900/[0.06] pt-3 text-[0.8rem] font-semibold text-flame-500">
            <span className="size-2 rounded-full bg-flame-500" aria-hidden="true" />
            En attente de sa réponse
          </p>
        )}
        {o.assignable && (
          <Button variant={o.provider ? "outline" : "solid"} onClick={() => setAssignOpen(true)} className="mt-3 h-12 text-[0.92rem]" iconAnim="">
            {o.provider ? "Proposer à un autre prestataire" : "Assigner un prestataire"}
          </Button>
        )}
      </section>

      {/* Client */}
      <SectionTitle>Client</SectionTitle>
      <section className="flex flex-col gap-3 rounded-[2rem] bg-white p-5 shadow-card">
        <Line icon={UserRound}>
          <span className="font-semibold">{o.client?.fullName || "—"}</span>
        </Line>
        {o.client?.phone && (
          <Line icon={Phone}>
            <a href={`tel:${o.client.phone}`} className="font-semibold text-brand-700">
              {o.client.phone}
            </a>
          </Line>
        )}
        {o.client?.email && (
          <Line icon={Mail}>
            <a href={`mailto:${o.client.email}`} className="text-brand-700">
              {o.client.email}
            </a>
          </Line>
        )}
      </section>

      {/* Demande */}
      <SectionTitle>Demande</SectionTitle>
      <section className="flex flex-col gap-3 rounded-[2rem] bg-white p-5 shadow-card">
        <Line icon={MapPin}>{[o.address, o.commune].filter(Boolean).join(", ") || "—"}</Line>
        <Line icon={CalendarDays}>{o.desiredDate ? <span className="first-letter:uppercase">{longDate(o.desiredDate)}</span> : "Date à définir"}</Line>
        {o.frequency && <Line icon={Repeat}>{FREQ[o.frequency] || o.frequency}</Line>}
        {o.need && <p className="whitespace-pre-line rounded-2xl bg-paper p-3.5 text-[0.9rem] leading-relaxed text-ink-900/80">{o.need}</p>}
      </section>

      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6">
      {/* Gestion */}
      <SectionTitle>Gérer la commande</SectionTitle>
      <section className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <SoftField label="Prix client (CDF)" icon={Wallet} type="number" inputMode="numeric" min="0" value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} />
          <SoftField label="Prestataire (CDF)" icon={Wallet} type="number" inputMode="numeric" min="0" value={form.providerAmount} onChange={(e) => setForm((f) => ({ ...f, providerAmount: e.target.value }))} />
        </div>
        <p className="px-1 text-[0.75rem] text-ink-600">
          Le prix client n’est jamais montré au prestataire.
          {formMargin != null && (
            <>
              {" "}
              Marge : <strong className={formMargin < 0 ? "text-coral-800" : "text-brand-700"}>{cdf(formMargin)}</strong>
            </>
          )}
        </p>
        <PickerField label="Statut" title="Statut de la commande" icon={Flag} value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} options={STATUS_OPTIONS} />
        <Button variant="solid" onClick={save} loading={busy === "save"} icon={Check} iconAnim="icon-draw">
          Enregistrer
        </Button>
      </section>

      {o.payouts?.length > 0 && (
        <>
          <SectionTitle>Versement prestataire</SectionTitle>
          <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
            {o.payouts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                <span className="min-w-0 text-[0.85rem]">
                  <span className="block truncate font-semibold text-brand-900">{p.reference}</span>
                  <span className="block text-ink-600">Commission {cdf(p.commission)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <span className="font-bold tabular-nums">{cdf(p.amount)}</span>
                  <Badge tone={PAYOUT_STATUS[p.status]?.tone}>{PAYOUT_STATUS[p.status]?.label}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {o.review && (
        <>
          <SectionTitle>Avis du client</SectionTitle>
          <section className="rounded-[2rem] bg-white p-5 shadow-card">
            <Stars value={o.review.rating} />
            {o.review.body && <p className="mt-2 text-[0.9rem] text-ink-900/75">{o.review.body}</p>}
          </section>
        </>
      )}

      </div>
      </div>

      <Sheet open={assignOpen} onClose={() => setAssignOpen(false)} title="Choisir un prestataire">
        <div className="mb-3">
          <Alert>{msg.error}</Alert>
        </div>
        {candidates.length ? (
          <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-2xl bg-white shadow-card">
            {candidates.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() => assign(p.id)}
                  className="pressable flex w-full items-center gap-3 px-4 py-3.5 text-left disabled:opacity-60"
                >
                  <span className="hero-shell grid size-10 shrink-0 place-items-center rounded-full text-[0.8rem] font-bold text-white" aria-hidden="true">
                    {initials(p.fullName || "")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 font-bold text-brand-900">
                      <span className="truncate">{p.fullName}</span>
                      {p.preferred && <Heart className="size-4 shrink-0 fill-flame-500 text-flame-500" aria-label="Choisi ou favori du client" />}
                    </span>
                    {p.requested && <span className="block text-[0.76rem] font-semibold text-flame-500">Choisi par le client à la commande</span>}
                    <span className="block truncate text-[0.8rem] text-ink-600">
                      {p.metier}
                      {p.commune ? `, ${p.commune}` : ""}
                      {p.rating ? `, ${Number(p.rating).toFixed(1)} ★ (${p.reviews})` : ", nouveau"}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-leaf-100 px-3 py-1.5 text-[0.8rem] font-bold text-brand-700">{busy === `assign-${p.id}` ? "…" : "Proposer"}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl bg-white p-4 text-[0.88rem] text-ink-600 shadow-card">Aucun prestataire approuvé pour ce service.</p>
        )}
      </Sheet>
    </div>
  );
}

export default function AdminOrderPage() {
  return (
    <>
      <Header back="/admin/commandes/" title="Commande" />
      <Screen>
        <Suspense fallback={<Skeleton rows={4} />}>
          <AdminOrderDetail />
        </Suspense>
      </Screen>
    </>
  );
}
