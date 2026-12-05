"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { CalendarDays, Check, Mail, MapPin, Navigation, Phone, Repeat, UserRound, Wallet } from "lucide-react";
import { Alert, Badge, Button, Field, Header, Screen, Skeleton, Stars } from "@/app-ui/components/ui";
import { api } from "@/app-ui/lib/api";
import { useAccess } from "@/app-ui/lib/access";
import { useLoad } from "@/app-ui/lib/useLoad";
import { cdf, domainOf, longDate, ORDER_STATUS, PAYOUT_STATUS, timeAgo } from "@/app-ui/lib/format";
import { success } from "@/app-ui/lib/native";

const STEPS = ["Commande reçue", "Prestataire proposé", "Confirmée", "En cours", "Terminée"];
const stepOf = (s) => ({ nouvelle: 0, proposee: 1, confirmee: 2, programmee: 2, en_cours: 3, terminee: 4 })[s] ?? 0;
const TRIP_LABEL = { en_route: "Le prestataire est en route", arrive: "Le prestataire est arrivé", termine: "Trajet terminé", annule: "Trajet annulé" };
const STATUS_OPTIONS = ["nouvelle", "proposee", "confirmee", "programmee", "en_cours", "terminee", "annulee"].map((s) => ({ value: s, label: ORDER_STATUS[s]?.label || s }));
const FREQ = { ponctuelle: "Une seule fois", hebdomadaire: "Chaque semaine", mensuelle: "Chaque mois" };

function Panel({ title, children, className = "" }) {
  return (
    <section aria-label={title} className={`rounded-[1.4rem] bg-white p-5 shadow-card ${className}`}>
      <h2 className="mb-3 text-[1.05rem] font-extrabold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Row({ icon: Icon, children }) {
  return (
    <p className="flex items-start gap-2.5 text-[0.92rem]">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-600" aria-hidden="true" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Timeline({ status, trip }) {
  const cancelled = status === "annulee";
  const step = stepOf(status);
  return (
    <Panel title="Suivi">
      {cancelled ? (
        <p className="rounded-2xl bg-coral-100 p-3 text-[0.9rem] font-semibold text-coral-800">Commande annulée.</p>
      ) : (
        <ol className="flex flex-col gap-3">
          {STEPS.map((label, i) => {
            const done = i < step || status === "terminee";
            const current = i === step && status !== "terminee";
            return (
              <li key={label} className="flex items-center gap-3" aria-current={current ? "step" : undefined}>
                <span
                  className={`grid size-7 shrink-0 place-items-center rounded-full ${
                    done ? "bg-brand-700 text-white" : current ? "bg-leaf-500 text-white ring-4 ring-leaf-500/20" : "border-2 border-ink-900/10 bg-white"
                  }`}
                >
                  {done && <Check className="size-4" strokeWidth={3} aria-hidden="true" />}
                  {current && <span className="size-2 rounded-full bg-white" aria-hidden="true" />}
                </span>
                <span className={`text-[0.92rem] ${done || current ? "font-semibold text-ink-900" : "text-ink-600"}`}>{label}</span>
              </li>
            );
          })}
        </ol>
      )}
      {trip && (
        <p className="mt-4 flex items-center gap-2.5 rounded-2xl bg-leaf-100 p-3 text-[0.88rem] font-semibold text-brand-800">
          <Navigation className="size-4 shrink-0" aria-hidden="true" />
          {TRIP_LABEL[trip.status] || "Trajet en cours"}
          {trip.startedAt ? <span className="font-normal text-ink-600">, parti {timeAgo(trip.startedAt)}</span> : null}
        </p>
      )}
    </Panel>
  );
}

/** Proposer (ou reproposer) un prestataire : favoris du client d'abord, puis suggestions. */
function AssignForm({ order, onDone }) {
  const options = [...(order.clientPreferredProviders || []), ...(order.suggestedProviders || []).filter((p) => !(order.clientPreferredProviders || []).some((q) => q.id === p.id))];
  const [providerId, setProviderId] = useState(order.provider?.id ? String(order.provider.id) : options[0] ? String(options[0].id) : "");
  const [amount, setAmount] = useState(order.amount ? String(order.amount) : "");
  const [providerAmount, setProviderAmount] = useState(order.providerAmount ? String(order.providerAmount) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!options.length) return <p className="text-[0.9rem] text-ink-600">Aucun prestataire validé ne correspond à ce service pour le moment.</p>;

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api.assignOrder(order.id, {
        providerProfileId: Number(providerId),
        ...(amount ? { amount: Number(amount) } : {}),
        ...(providerAmount ? { providerAmount: Number(providerAmount) } : {}),
      });
      success();
      onDone(res, res.message || "Proposition envoyée au prestataire.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Field
        label="Prestataire"
        as="select"
        value={providerId}
        onChange={(e) => setProviderId(e.target.value)}
        options={options.map((p) => ({
          value: String(p.id),
          label: `${p.preferred ? "★ " : ""}${p.fullName || "—"} · ${p.metier}${p.commune ? ` · ${p.commune}` : ""}${p.rating ? ` · ${Number(p.rating).toFixed(1)}/5` : ""}`,
        }))}
        hint="★ = choisi ou favori du client."
      />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Prix client (CDF)" type="number" min="0" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label="Rémunération (CDF)" type="number" min="0" inputMode="numeric" value={providerAmount} onChange={(e) => setProviderAmount(e.target.value)} />
      </div>
      <Alert>{error}</Alert>
      <Button onClick={submit} loading={busy} disabled={!providerId}>
        {order.provider ? "Reproposer la mission" : "Proposer la mission"}
      </Button>
    </div>
  );
}

function StatusForm({ order, onDone }) {
  const [status, setStatus] = useState(order.status);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api.patchAdminOrder(order.id, { status, ...(note.trim() ? { note: note.trim() } : {}) });
      success();
      setNote("");
      onDone(res, "Statut mis à jour : le client est prévenu.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <Field label="Statut" as="select" value={status} onChange={(e) => setStatus(e.target.value)} options={STATUS_OPTIONS} />
      <Field label="Note pour le client (facultatif)" as="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. : le prestataire arrivera vers 9 h." />
      <Alert>{error}</Alert>
      <Button variant="ghost" onClick={submit} loading={busy} disabled={status === order.status && !note.trim()}>
        Mettre à jour le statut
      </Button>
    </div>
  );
}

function AmountsForm({ order, onDone }) {
  const [amount, setAmount] = useState(order.amount ? String(order.amount) : "");
  const [providerAmount, setProviderAmount] = useState(order.providerAmount ? String(order.providerAmount) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setAmount(order.amount ? String(order.amount) : "");
    setProviderAmount(order.providerAmount ? String(order.providerAmount) : "");
  }, [order.amount, order.providerAmount]);
  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api.patchAdminOrder(order.id, { amount: Number(amount || 0), providerAmount: Number(providerAmount || 0) });
      success();
      onDone(res, "Montants enregistrés.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Prix client (CDF)" type="number" min="0" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} hint="0 = sur devis" />
        <Field label="Rémunération (CDF)" type="number" min="0" inputMode="numeric" value={providerAmount} onChange={(e) => setProviderAmount(e.target.value)} />
      </div>
      <Alert>{error}</Alert>
      <Button variant="ghost" onClick={submit} loading={busy}>
        Enregistrer les montants
      </Button>
    </div>
  );
}

export default function AdminOrderDetail() {
  const { id } = useParams();
  const { can } = useAccess();
  const { data, setData, error, loading, reload } = useLoad(() => api.adminOrder(id), [id]);
  const [notice, setNotice] = useState("");
  const o = data?.item;
  const canManage = can("requests.manage", "assignments.manage", "planning.manage");

  const done = async (res, message) => {
    setNotice(message);
    if (res?.item) setData({ item: res.item });
    else await reload({ silent: true });
  };

  if (loading) {
    return (
      <>
        <Header back="/admin/commandes" title="Commande" />
        <Screen>
          <Skeleton rows={5} />
        </Screen>
      </>
    );
  }
  if (error || !o) {
    return (
      <>
        <Header back="/admin/commandes" title="Commande" />
        <Screen>
          <Alert>{error || "Commande introuvable."}</Alert>
        </Screen>
      </>
    );
  }

  const d = domainOf(o.domain, o.domain);
  const st = o.status === "proposee" ? { label: "Attend le prestataire", tone: "bg-flame-100 text-flame-500" } : ORDER_STATUS[o.status] || { label: o.status };

  return (
    <>
      <Header back="/admin/commandes" title={o.metier || d.name} subtitle={`${o.reference}${o.createdAt ? `, reçue ${timeAgo(o.createdAt)}` : ""}`} action={<Badge tone={st.tone}>{st.label}</Badge>} />
      <Screen>
        <Alert tone="info">{notice}</Alert>
        <div className="mt-2 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start">
          <div className="flex flex-col gap-5">
            <Timeline status={o.status} trip={o.trip} />

            <Panel title="Demande">
              <div className="flex flex-col gap-2.5">
                <Row icon={MapPin}>{[o.address, o.commune].filter(Boolean).join(", ") || "—"}</Row>
                <Row icon={CalendarDays}>{o.desiredDate ? <span className="first-letter:uppercase">{longDate(o.desiredDate)}</span> : "Date à définir"}</Row>
                {o.frequency && <Row icon={Repeat}>{FREQ[o.frequency] || o.frequency}</Row>}
              </div>
              {o.need && <p className="mt-3 whitespace-pre-line rounded-2xl bg-[#f6f7f5] p-3.5 text-[0.92rem] leading-relaxed text-ink-900/85">{o.need}</p>}
            </Panel>

            <Panel title="Client">
              <div className="flex flex-col gap-2.5">
                <Row icon={UserRound}>
                  {o.client?.id ? (
                    <span className="font-semibold">{o.client.fullName || "—"}</span>
                  ) : (
                    "—"
                  )}
                </Row>
                {o.client?.phone && (
                  <Row icon={Phone}>
                    <a href={`tel:${o.client.phone}`} className="font-semibold text-brand-700 hover:underline">
                      {o.client.phone}
                    </a>
                  </Row>
                )}
                {o.client?.email && (
                  <Row icon={Mail}>
                    <a href={`mailto:${o.client.email}`} className="text-brand-700 hover:underline">
                      {o.client.email}
                    </a>
                  </Row>
                )}
              </div>
            </Panel>

            <Panel title="Prestataire">
              {o.provider ? (
                <div className="flex flex-col gap-2.5">
                  <Row icon={UserRound}>
                    <Link href={`/admin/prestataires/${o.provider.id}`} className="font-semibold text-brand-700 hover:underline">
                      {o.provider.fullName || "—"}
                    </Link>
                    <span className="text-ink-600">
                      {" "}
                      · {o.provider.metier}
                      {o.provider.rating ? ` · ${Number(o.provider.rating).toFixed(1)}/5` : ""}
                    </span>
                  </Row>
                  {o.provider.phone && (
                    <Row icon={Phone}>
                      <a href={`tel:${o.provider.phone}`} className="font-semibold text-brand-700 hover:underline">
                        {o.provider.phone}
                      </a>
                    </Row>
                  )}
                  {o.status === "proposee" && <p className="rounded-2xl bg-flame-100 p-3 text-[0.85rem] font-semibold text-flame-500">En attente de sa réponse.</p>}
                </div>
              ) : (
                <p className="rounded-2xl bg-flame-100 p-3 text-[0.88rem] font-semibold text-flame-500">Aucun prestataire : proposez-en un ci-contre.</p>
              )}
            </Panel>
          </div>

          <div className="flex flex-col gap-5">
            {canManage && o.assignable && (
              <Panel title={o.provider ? "Changer de prestataire" : "Proposer un prestataire"}>
                <AssignForm key={`a${o.id}-${o.status}-${o.provider?.id}`} order={o} onDone={done} />
              </Panel>
            )}
            {canManage && (
              <Panel title="Statut">
                <StatusForm key={`s${o.id}-${o.status}`} order={o} onDone={done} />
              </Panel>
            )}

            <Panel title="Finances">
              <dl className="grid grid-cols-3 gap-2">
                {[
                  ["Prix client", o.amount ? cdf(o.amount) : "Sur devis"],
                  ["Prestataire", o.providerAmount != null ? cdf(o.providerAmount) : "—"],
                  ["Marge", o.margin != null ? cdf(o.margin) : "—"],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-2xl bg-[#f6f7f5] p-3">
                    <dt className="text-xs font-semibold text-ink-600">{k}</dt>
                    <dd className="mt-0.5 truncate font-extrabold tabular-nums">{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 flex items-center gap-2 text-[0.88rem] text-ink-600">
                <Wallet className="size-4" aria-hidden="true" />
                Payé par le client : <strong className="text-ink-900">{cdf(o.paymentsTotal || 0)}</strong>
              </p>
              {(o.payouts || []).map((p) => {
                const ps = PAYOUT_STATUS[p.status] || { label: p.status };
                return (
                  <p key={p.id} className="mt-2 flex items-center justify-between gap-3 text-[0.88rem]">
                    <span>Versement prestataire {cdf(p.amount)}</span>
                    <Badge tone={ps.tone}>{ps.label}</Badge>
                  </p>
                );
              })}
              {canManage && (
                <div className="mt-4 border-t border-ink-900/[0.07] pt-4">
                  <AmountsForm order={o} onDone={done} />
                </div>
              )}
            </Panel>

            {o.review && (
              <Panel title="Avis du client">
                <Stars value={o.review.rating} />
                {o.review.body && <p className="mt-2 text-[0.92rem] text-ink-900/80">{o.review.body}</p>}
              </Panel>
            )}
          </div>
        </div>
      </Screen>
    </>
  );
}
