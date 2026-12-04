"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, RefreshCw, Wallet, XCircle } from "lucide-react";
import Seo from "../../lib/Seo";
import Button from "../../components/ui/Button";
import Field from "../../components/ui/Field";
import { api } from "../../lib/api";

function formatCdf(n) {
  return `${Number(n || 0).toLocaleString("fr-FR")} CDF`;
}

const STATUS = {
  a_verser: { label: "À recevoir", icon: Clock, tone: "bg-gold-100 text-gold-800" },
  verse: { label: "Reçu", icon: CheckCircle2, tone: "bg-teal-50 text-teal-800" },
  annule: { label: "Annulé", icon: XCircle, tone: "bg-coral-100/70 text-coral-800" },
};

const METHODS = [
  { value: "mobile_money", label: "Mobile Money (M-Pesa, Airtel, Orange)" },
  { value: "bank", label: "Virement bancaire" },
  { value: "cash", label: "Espèces au bureau SaaCare" },
];
const METHOD_LABEL = Object.fromEntries(METHODS.map((m) => [m.value, m.label.split(" (")[0]]));

const FILTERS = [
  { key: "all", label: "Tout" },
  { key: "a_verser", label: "À recevoir" },
  { key: "verse", label: "Reçus" },
];

export default function PrestataireGains() {
  const [summary, setSummary] = useState(null);
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("all");
  const [account, setAccount] = useState({ payoutMethod: "mobile_money", payoutAccount: "" });
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountMsg, setAccountMsg] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.prestataireGains();
      setSummary(data.summary || null);
      setItems(data.items || []);
      setAccount({ payoutMethod: data.payoutMethod || "mobile_money", payoutAccount: data.payoutAccount || "" });
      setError("");
    } catch (err) {
      setError(err.message || "Impossible de charger vos gains.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const saveAccount = async (e) => {
    e.preventDefault();
    setSavingAccount(true);
    setAccountMsg("");
    try {
      await api.updatePrestataireProfil({ payoutMethod: account.payoutMethod, payoutAccount: account.payoutAccount.trim() || null });
      setAccountMsg("Compte de versement enregistré.");
    } catch (err) {
      setAccountMsg(err.message || "Enregistrement impossible.");
    } finally {
      setSavingAccount(false);
    }
  };

  const shown = items.filter((p) => filter === "all" || p.status === filter);

  return (
    <>
      <Seo title="Gains" path="/prestataire/gains" noindex />
      <div className="rounded-2xl border border-ink-900/8 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl font-bold text-ink-900">Gains & versements</h1>
            <p className="mt-2 max-w-xl text-sm text-ink-900/60">
              Chaque mission terminée génère un versement : montant de la mission moins la commission SaaCare. Vous êtes notifié dès
              qu’il est envoyé.
            </p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Actualiser
          </Button>
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-coral-500/30 bg-coral-100/60 px-3 py-2 text-sm text-coral-800" role="alert">
            {error}
          </p>
        )}

        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-gold-500/25 bg-gold-100/50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-gold-800/80">À recevoir</p>
            <p className="mt-2 font-display text-2xl font-bold text-ink-900">{summary?.pendingFormatted || formatCdf(summary?.pending)}</p>
            <p className="mt-1 text-xs text-ink-900/50">{summary?.pendingCount ?? 0} versement(s) en attente</p>
          </div>
          <div className="rounded-xl border border-teal-600/15 bg-teal-50/60 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800/70">Reçu ce mois</p>
            <p className="mt-2 font-display text-2xl font-bold text-teal-900">{summary?.monthFormatted || formatCdf(summary?.month)}</p>
          </div>
          <div className="rounded-xl border border-ink-900/8 bg-paper-100/50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-900/45">Total reçu</p>
            <p className="mt-2 font-display text-2xl font-bold text-ink-900">{summary?.totalFormatted || formatCdf(summary?.total)}</p>
            <p className="mt-1 text-xs text-ink-900/50">{summary?.paidCount ?? 0} versement(s)</p>
          </div>
          <div className="rounded-xl border border-ink-900/8 bg-paper-100/50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-900/45">Missions terminées</p>
            <p className="mt-2 font-display text-2xl font-bold text-ink-900">{summary?.completedMissions ?? 0}</p>
          </div>
        </div>

        <form onSubmit={saveAccount} className="mt-6 rounded-xl border border-ink-900/8 bg-paper-100/40 p-4 sm:p-5">
          <h2 className="font-display text-lg font-bold text-ink-900">Où recevoir vos paiements</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field
              id="payout-method"
              label="Méthode"
              as="select"
              value={account.payoutMethod}
              onChange={(e) => setAccount((a) => ({ ...a, payoutMethod: e.target.value }))}
              options={METHODS}
            />
            <Field
              id="payout-account"
              label={account.payoutMethod === "bank" ? "IBAN / n° de compte" : account.payoutMethod === "cash" ? "Bureau ou précision" : "Numéro Mobile Money"}
              value={account.payoutAccount}
              onChange={(e) => setAccount((a) => ({ ...a, payoutAccount: e.target.value }))}
              placeholder={account.payoutMethod === "mobile_money" ? "+243 …" : ""}
            />
            <Button type="submit" size="sm" disabled={savingAccount} withArrow={false}>
              {savingAccount ? "Enregistrement…" : "Enregistrer"}
            </Button>
          </div>
          {accountMsg && (
            <p className="mt-2 text-sm text-teal-800" role="status">
              {accountMsg}
            </p>
          )}
        </form>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filtrer les versements">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold transition-colors ${
                filter === f.key ? "bg-teal-800 text-white" : "bg-paper-100 text-ink-900 hover:bg-teal-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <ul className="mt-4 flex flex-col gap-3">
          {shown.map((p) => {
            const st = STATUS[p.status] || STATUS.a_verser;
            const Icon = st.icon;
            return (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink-900/8 bg-paper-100/50 px-4 py-3">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-9 place-items-center rounded-lg bg-teal-50 text-teal-700">
                    <Wallet className="size-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-ink-900">
                      {p.orderLabel || "Versement"}
                      {p.orderReference ? <span className="font-normal text-ink-900/50"> · {p.orderReference}</span> : null}
                    </p>
                    <p className="text-xs text-ink-900/55">
                      {p.commission ? `${formatCdf(p.grossAmount)} − ${formatCdf(p.commission)} de commission · ` : ""}
                      {METHOD_LABEL[p.method] || p.method}
                    </p>
                    <p className="mt-0.5 font-mono text-[0.7rem] text-ink-900/40">
                      {p.reference}
                      {p.status === "verse" && p.paidAt ? ` · reçu le ${new Date(p.paidAt).toLocaleDateString("fr-FR", { dateStyle: "medium" })}` : ""}
                      {p.transactionRef ? ` · réf. ${p.transactionRef}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-display text-lg font-bold tabular-nums text-ink-900">{formatCdf(p.amount)}</span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${st.tone}`}>
                    <Icon className="size-3.5" aria-hidden="true" />
                    {st.label}
                  </span>
                </div>
              </li>
            );
          })}
          {!loading && !shown.length && !error && (
            <li className="rounded-xl border border-dashed border-ink-900/15 px-4 py-10 text-center text-sm text-ink-900/50">
              {filter === "all" ? "Aucun versement pour le moment : terminez une mission pour en générer un." : "Rien dans cette catégorie."}
            </li>
          )}
        </ul>
      </div>
    </>
  );
}
