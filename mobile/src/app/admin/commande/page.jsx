"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarDays, Heart, Mail, MapPin, Phone, Star, UserRound } from "lucide-react";
import { Alert, Badge, Button, Card, Field, Header, IconTile, Screen, Sheet, Skeleton, Stars } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { domainOf, ORDER_STATUS, PAYOUT_STATUS, cdf, longDate } from "@/lib/format";
import { success } from "@/lib/native";

const STATUS_OPTIONS = Object.entries(ORDER_STATUS).map(([value, v]) => ({ value, label: v.label }));

function Row({ icon: Icon, children }) {
  return (
    <div className="flex items-start gap-3 text-[0.95rem]">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-600" aria-hidden="true" />
      <span className="min-w-0 break-words">{children}</span>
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
  const st = ORDER_STATUS[o.status] || { label: o.status };
  const preferred = o.clientPreferredProviders || [];
  const candidates = [...preferred, ...(o.suggestedProviders || []).filter((s) => !preferred.some((p) => p.id === s.id))];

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
      <Card className="flex items-center gap-4">
        <IconTile icon={d.icon} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.06em] text-ink-600">{o.reference}</p>
          <p className="truncate text-xl font-extrabold">{o.metier || d.name}</p>
          <p className="text-sm text-ink-600">
            Client {o.amount ? cdf(o.amount) : "à fixer"} · Prestataire {o.providerAmount != null ? cdf(o.providerAmount) : "à fixer"}
          </p>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <p className="text-sm font-bold uppercase tracking-[0.06em] text-ink-600">Client</p>
          <Row icon={UserRound}>{o.client?.fullName}</Row>
          {o.client?.phone && (
            <Row icon={Phone}>
              <a href={`tel:${o.client.phone}`} className="font-semibold text-brand-700">
                {o.client.phone}
              </a>
            </Row>
          )}
          {o.client?.email && <Row icon={Mail}>{o.client.email}</Row>}
          <Row icon={MapPin}>{[o.address, o.commune].filter(Boolean).join(", ")}</Row>
          {o.desiredDate && (
            <Row icon={CalendarDays}>
              <span className="first-letter:uppercase">{longDate(o.desiredDate)}</span>
            </Row>
          )}
        </Card>

        <Card className="flex flex-col gap-3">
          <p className="text-sm font-bold uppercase tracking-[0.06em] text-ink-600">Prestataire</p>
          {o.provider ? (
            <>
              <Row icon={UserRound}>
                {o.provider.fullName} · <span className="text-ink-600">{o.provider.metier}</span>
              </Row>
              {o.provider.phone && (
                <Row icon={Phone}>
                  <a href={`tel:${o.provider.phone}`} className="font-semibold text-brand-700">
                    {o.provider.phone}
                  </a>
                </Row>
              )}
              <Stars value={Math.round(o.provider.rating || 0)} />
            </>
          ) : (
            <p className="text-[0.95rem] text-ink-600">Aucun prestataire assigné.</p>
          )}
          {o.assignable && (
            <Button variant={o.provider ? "outline" : "primary"} onClick={() => setAssignOpen(true)} className="mt-1">
              {o.provider ? "Proposer à un autre" : "Assigner un prestataire"}
            </Button>
          )}
        </Card>
      </div>

      <Card>
        <p className="mb-2 text-sm font-bold uppercase tracking-[0.06em] text-ink-600">Besoin</p>
        <p className="rounded-2xl bg-[#F4F5F3] p-4 text-[0.95rem] text-ink-900/80">{o.need}</p>
      </Card>

      <Card className="flex flex-col gap-4">
        <p className="text-sm font-bold uppercase tracking-[0.06em] text-ink-600">Gérer la commande</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Prix client (FC)"
            hint="Ce que le client paie. Jamais montré au prestataire."
            type="number"
            inputMode="numeric"
            min="0"
            value={form.amount}
            onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
          />
          <Field
            label="Montant prestataire (FC)"
            hint={`Convenu avec le prestataire. Commission SaaCare prélevée dessus.`}
            type="number"
            inputMode="numeric"
            min="0"
            value={form.providerAmount}
            onChange={(e) => setForm((f) => ({ ...f, providerAmount: e.target.value }))}
          />
        </div>
        {form.amount !== "" && form.providerAmount !== "" && (
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#F4F5F3] p-3 text-center text-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-600">Client</p>
              <p className="font-extrabold">{cdf(Number(form.amount))}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-600">Prestataire</p>
              <p className="font-extrabold">{cdf(Number(form.providerAmount))}</p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-600">Marge</p>
              <p className={`font-extrabold ${Number(form.amount) - Number(form.providerAmount) < 0 ? "text-coral-800" : "text-brand-700"}`}>
                {cdf(Number(form.amount) - Number(form.providerAmount))}
              </p>
            </div>
          </div>
        )}
        <Field label="Statut" as="select" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} options={STATUS_OPTIONS} />
        <Alert tone="info">{msg.ok}</Alert>
        <Alert>{assignOpen ? "" : msg.error}</Alert>
        <Button onClick={save} loading={busy === "save"}>
          Enregistrer
        </Button>
      </Card>

      {(o.payouts?.length > 0 || o.review) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {o.payouts?.length > 0 && (
            <Card className="flex flex-col gap-2">
              <p className="text-sm font-bold uppercase tracking-[0.06em] text-ink-600">Versement prestataire</p>
              {o.payouts.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-2">
                  <span className="text-sm">
                    {p.reference} · commission {cdf(p.commission)}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-extrabold">{cdf(p.amount)}</span>
                    <Badge tone={PAYOUT_STATUS[p.status]?.tone}>{PAYOUT_STATUS[p.status]?.label}</Badge>
                  </span>
                </div>
              ))}
            </Card>
          )}
          {o.review && (
            <Card>
              <p className="mb-2 text-sm font-bold uppercase tracking-[0.06em] text-ink-600">Avis du client</p>
              <Stars value={o.review.rating} />
              {o.review.body && <p className="mt-2 text-sm text-ink-900/70">{o.review.body}</p>}
            </Card>
          )}
        </div>
      )}

      <Sheet open={assignOpen} onClose={() => setAssignOpen(false)} title="Choisir un prestataire">
        <div className="mb-3">
          <Alert>{msg.error}</Alert>
        </div>
        <ul className="flex flex-col gap-2">
          {candidates.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => assign(p.id)}
                className="pressable flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-card disabled:opacity-60"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-bold">
                    {p.fullName}
                    {p.preferred && <Heart className="size-4 fill-flame-500 text-flame-500" aria-label="Préféré du client" />}
                  </span>
                  <span className="block truncate text-sm text-ink-600">
                    {p.metier} · {p.commune || "—"} ·{" "}
                    {p.rating ? (
                      <span className="inline-flex items-center gap-0.5 align-[-2px]">
                        <Star className="size-3.5 fill-sun-400 text-sun-400" aria-hidden="true" />
                        {Number(p.rating).toFixed(1).replace(".", ",")} ({p.reviews})
                      </span>
                    ) : (
                      "nouveau"
                    )}
                  </span>
                </span>
                <span className="rounded-xl bg-leaf-100 px-3 py-2 text-sm font-bold text-brand-700">{busy === `assign-${p.id}` ? "…" : "Proposer"}</span>
              </button>
            </li>
          ))}
          {!candidates.length && <li className="text-sm text-ink-600">Aucun prestataire approuvé pour ce service.</li>}
        </ul>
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
