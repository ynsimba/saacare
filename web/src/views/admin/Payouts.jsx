"use client";

import { useEffect, useState } from "react";
import { useOutletContext } from "@/lib/router";
import { Check, Plus, Wallet, X } from "lucide-react";
import Seo from "../../lib/Seo";
import { api } from "../../lib/api";
import Field from "../../components/ui/Field";
import Button from "../../components/ui/Button";
import { DeskAlert, DeskEmpty, DeskHeading } from "../../components/admin/DeskUI";

const STATUS = {
  a_verser: { label: "À verser", tone: "bg-desk-butter" },
  verse: { label: "Versé", tone: "bg-desk-mint" },
  annule: { label: "Annulé", tone: "bg-desk-pink" },
};

const METHODS = { mobile_money: "Mobile Money", cash: "Espèces", bank: "Virement bancaire" };
const METHOD_OPTIONS = Object.entries(METHODS).map(([value, label]) => ({ value, label }));
const FILTERS = [{ key: "all", label: "Tous" }, ...Object.entries(STATUS).map(([key, s]) => ({ key, label: s.label }))];

const cellBase = "bg-desk-canvas px-3 py-3 align-middle transition-colors duration-200 group-hover:bg-desk-mint/55";

function formatAmount(n) {
  if (n == null) return "—";
  return new Intl.NumberFormat("fr-CD", { style: "currency", currency: "CDF", maximumFractionDigits: 0 }).format(n);
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  } catch {
    return "—";
  }
}

const emptyForm = { providerProfileId: "", orderId: "", amount: "", method: "mobile_money", note: "" };

export default function AdminPayouts() {
  const { query = "" } = useOutletContext() || {};
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [providers, setProviders] = useState([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [paying, setPaying] = useState(null); // { id, transactionRef }
  const [busyId, setBusyId] = useState(null);

  const load = () =>
    api
      .adminPayouts()
      .then((res) => {
        setItems(res.items || []);
        setSummary(res.summary || null);
      })
      .catch((err) => setError(err.message || "Chargement impossible."));

  useEffect(() => {
    load();
    api
      .adminPrestataires()
      .then((res) => setProviders((res.items || []).filter((p) => p.status === "approved")))
      .catch(() => {});
  }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const onCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setOk("");
    try {
      const body = { providerProfileId: Number(form.providerProfileId), amount: Number(form.amount), method: form.method, note: form.note.trim() || null };
      if (form.orderId) body.orderId = Number(form.orderId);
      const res = await api.createAdminPayout(body);
      setOk(`Versement ${res.item.reference} programmé.`);
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (err) {
      setError(err.message || "Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (item, status, transactionRef) => {
    setBusyId(item.id);
    setError("");
    setOk("");
    try {
      await api.patchAdminPayout(item.id, { status, ...(transactionRef ? { transactionRef } : {}) });
      setOk(status === "verse" ? `Versement ${item.reference} marqué comme versé.` : `Versement ${item.reference} mis à jour.`);
      setPaying(null);
      load();
    } catch (err) {
      setError(err.message || "Mise à jour impossible.");
    } finally {
      setBusyId(null);
    }
  };

  const shown = items.filter(
    (p) =>
      (filter === "all" || p.status === filter) &&
      (!query ||
        [p.reference, p.orderReference, p.provider?.fullName, p.provider?.reference, p.transactionRef]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(query)))
  );

  const cards = summary
    ? [
        { label: "À verser", value: formatAmount(summary.dueAmount), hint: `${summary.dueCount} versement(s) en attente`, tone: "bg-desk-butter" },
        { label: "Déjà versé", value: formatAmount(summary.paidAmount), hint: `${summary.paidCount} versement(s)`, tone: "bg-desk-mint" },
        { label: "Commission SaaCare", value: formatAmount(summary.commissionEarned), hint: `Taux actuel : ${summary.commissionPercent} %`, tone: "bg-desk-lilac" },
      ]
    : [];

  return (
    <>
      <Seo title="Versements prestataires" path="/admin/versements" noindex />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <DeskHeading as="h1" count={items.length}>
            Versements prestataires
          </DeskHeading>
          <p className="mt-2 max-w-xl text-sm text-desk-ink/60">
            Chaque mission terminée crée un versement « à verser » (montant net après commission). Marquez-le comme versé une fois le
            transfert effectué : le prestataire est prévenu.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowForm((v) => !v);
            setOk("");
            setError("");
          }}
          className="inline-flex h-10 items-center gap-1.5 rounded-full bg-desk-ink px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          aria-expanded={showForm}
        >
          {showForm ? <X className="size-4" strokeWidth={1.75} aria-hidden="true" /> : <Plus className="size-4" strokeWidth={1.75} aria-hidden="true" />}
          {showForm ? "Fermer" : "Versement manuel"}
        </button>
      </div>

      {cards.length > 0 && (
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          {cards.map((c) => (
            <div key={c.label} className={`rounded-3xl p-4 sm:p-5 ${c.tone}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-desk-ink/60">{c.label}</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-desk-ink">{c.value}</p>
              <p className="mt-1 text-xs text-desk-ink/60">{c.hint}</p>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <form onSubmit={onCreate} className="mt-5 space-y-3 rounded-3xl bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold tracking-tight">Programmer un versement</h2>
          <p className="text-sm text-desk-ink/55">Prime, ajustement ou mission hors plateforme : le montant indiqué est le net versé.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Prestataire"
              as="select"
              searchable
              required
              value={form.providerProfileId}
              onChange={set("providerProfileId")}
              placeholder="Nom ou référence…"
              options={[
                { value: "", label: "— Choisir —" },
                ...providers.map((p) => ({ value: String(p.id), label: `${p.user?.fullName || p.reference} (${p.reference})` })),
              ]}
            />
            <Field label="Montant net (CDF)" type="number" min="1" required value={form.amount} onChange={set("amount")} />
            <Field label="Méthode" as="select" value={form.method} onChange={set("method")} options={METHOD_OPTIONS} />
            <Field label="Note" value={form.note} onChange={set("note")} />
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button type="submit" disabled={saving || !form.amount || !form.providerProfileId} withArrow={false}>
              {saving ? "Enregistrement…" : "Programmer"}
            </Button>
            <Button type="button" variant="ghost" withArrow={false} onClick={() => setShowForm(false)}>
              Annuler
            </Button>
          </div>
        </form>
      )}

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filtrer par statut">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={() => setFilter(f.key)}
            aria-pressed={filter === f.key}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
              filter === f.key ? "bg-desk-ink text-white" : "bg-white text-desk-ink hover:bg-desk-mint"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {ok && <p className="mt-4 text-sm font-medium text-teal-800" role="status">{ok}</p>}
      {error && (
        <div className="mt-4">
          <DeskAlert>{error}</DeskAlert>
        </div>
      )}

      {shown.length ? (
        <div className="mt-5 overflow-x-auto rounded-3xl bg-white p-3 sm:p-4">
          <table className="w-full min-w-[56rem] border-separate border-spacing-y-2 text-left text-sm">
            <caption className="sr-only">Versements aux prestataires</caption>
            <thead>
              <tr className="text-xs font-medium uppercase tracking-wide text-desk-ink/55">
                <th scope="col" className="px-3 pb-1 font-medium">Référence</th>
                <th scope="col" className="px-3 pb-1 font-medium">Prestataire</th>
                <th scope="col" className="px-3 pb-1 font-medium">Mission</th>
                <th scope="col" className="px-3 pb-1 font-medium">Brut / commission</th>
                <th scope="col" className="px-3 pb-1 font-medium">Net</th>
                <th scope="col" className="px-3 pb-1 font-medium">Compte</th>
                <th scope="col" className="px-3 pb-1 font-medium">Statut</th>
                <th scope="col" className="px-3 pb-1 font-medium"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => {
                const st = STATUS[p.status] || { label: p.status, tone: "bg-white" };
                const busy = busyId === p.id;
                return (
                  <tr key={p.id} className="group">
                    <td className={`${cellBase} rounded-l-2xl pl-4`}>
                      <span className="font-mono text-xs font-bold">{p.reference}</span>
                      <span className="block text-xs text-desk-ink/50">{formatDate(p.createdAt)}</span>
                    </td>
                    <td className={cellBase}>
                      {p.provider?.fullName || "—"}
                      <span className="block font-mono text-xs text-desk-ink/50">{p.provider?.reference}</span>
                    </td>
                    <td className={cellBase}>
                      {p.orderReference || "—"}
                      {p.orderLabel && <span className="block text-xs text-desk-ink/50">{p.orderLabel}</span>}
                    </td>
                    <td className={`${cellBase} tabular-nums text-desk-ink/70`}>
                      {formatAmount(p.grossAmount)}
                      <span className="block text-xs">− {formatAmount(p.commission)}</span>
                    </td>
                    <td className={`${cellBase} font-semibold tabular-nums`}>{formatAmount(p.amount)}</td>
                    <td className={cellBase}>
                      {METHODS[p.method] || p.method}
                      <span className="block text-xs text-desk-ink/50">{p.provider?.payoutAccount || "Compte non renseigné"}</span>
                    </td>
                    <td className={cellBase}>
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${st.tone}`}>{st.label}</span>
                      {p.status === "verse" && (
                        <span className="mt-1 block text-xs text-desk-ink/50">
                          {formatDate(p.paidAt)}
                          {p.transactionRef ? ` · ${p.transactionRef}` : ""}
                        </span>
                      )}
                    </td>
                    <td className={`${cellBase} rounded-r-2xl pr-4 text-right`}>
                      {p.status === "a_verser" &&
                        (paying?.id === p.id ? (
                          <form
                            className="flex items-center justify-end gap-1.5"
                            onSubmit={(e) => {
                              e.preventDefault();
                              updateStatus(p, "verse", paying.transactionRef.trim());
                            }}
                          >
                            <label className="sr-only" htmlFor={`tx-${p.id}`}>Référence de transaction</label>
                            <input
                              id={`tx-${p.id}`}
                              autoFocus
                              value={paying.transactionRef}
                              onChange={(e) => setPaying({ id: p.id, transactionRef: e.target.value })}
                              placeholder="Réf. transaction (opt.)"
                              className="h-9 w-40 rounded-full border border-desk-ink/15 bg-white px-3 text-xs"
                            />
                            <button type="submit" disabled={busy} className="inline-flex h-9 items-center gap-1 rounded-full bg-desk-ink px-3 text-xs font-semibold text-white disabled:opacity-50">
                              <Check className="size-3.5" aria-hidden="true" /> Confirmer
                            </button>
                            <button type="button" onClick={() => setPaying(null)} className="grid size-9 place-items-center rounded-full bg-white" aria-label="Annuler">
                              <X className="size-3.5" aria-hidden="true" />
                            </button>
                          </form>
                        ) : (
                          <div className="flex justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setPaying({ id: p.id, transactionRef: "" })}
                              className="inline-flex h-9 items-center gap-1 rounded-full bg-desk-ink px-3 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              <Wallet className="size-3.5" aria-hidden="true" /> Marquer versé
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                if (window.confirm(`Annuler le versement ${p.reference} ?`)) updateStatus(p, "annule");
                              }}
                              className="h-9 rounded-full bg-white px-3 text-xs font-semibold text-desk-ink hover:bg-desk-pink disabled:opacity-50"
                            >
                              Annuler
                            </button>
                          </div>
                        ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        !error && (
          <div className="mt-5">
            <DeskEmpty icon={Wallet}>
              {query || filter !== "all" ? "Aucun versement ne correspond." : "Aucun versement pour l’instant : ils apparaissent quand une mission est terminée."}
            </DeskEmpty>
          </div>
        )
      )}
    </>
  );
}
