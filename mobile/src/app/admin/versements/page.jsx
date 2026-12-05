"use client";

import { useState } from "react";
import { Check, CheckCircle2, CircleCheck, Clock, Hash, Percent, Search, Wallet, XCircle } from "lucide-react";
import { Alert, Button, Content, Dot, Hero, KpiTile, Reveal, Segmented, Sheet, Skeleton, SoftField } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { cdf, initials, shortDate } from "@/lib/format";
import { success, tap } from "@/lib/native";

const STATUS = {
  a_verser: { label: "À verser", icon: Clock, dot: "bg-flame-100 text-flame-500", text: "text-flame-500" },
  verse: { label: "Versé", icon: CheckCircle2, dot: "bg-leaf-100 text-brand-700", text: "text-brand-700" },
  annule: { label: "Annulé", icon: XCircle, dot: "bg-ink-900/[0.06] text-ink-600", text: "text-coral-800" },
};
const METHOD = { mobile_money: "Mobile Money", bank: "Virement", cash: "Espèces" };
const fold = (v) =>
  String(v || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();
const accountOf = (p) => [METHOD[p.provider?.payoutMethod] || METHOD[p.method], p.provider?.payoutAccount].filter(Boolean).join(", ");

/** Bloc des totaux : ce qui reste à verser et ce qui l'a été. */
function Summary({ s }) {
  const due = s?.dueCount || 0;
  return (
    <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-3 lg:gap-4">
      <li className="col-span-2 min-w-0 lg:col-span-1">
        <KpiTile
          icon={Wallet}
          label="À verser"
          value={s ? cdf(s.dueAmount) : "…"}
          tone={due ? "alert" : "default"}
          hint={s ? (due ? `${due} versement${due > 1 ? "s" : ""} en attente` : "Rien à verser") : ""}
          hintTone={due ? "alert" : "muted"}
        />
      </li>
      <li className="min-w-0">
        <KpiTile icon={CircleCheck} label="Déjà versé" value={s ? cdf(s.paidAmount) : "…"} hint="Aux prestataires" />
      </li>
      <li className="min-w-0">
        <KpiTile icon={Percent} label="Commission SaaCare" value={s ? cdf(s.commissionEarned) : "…"} hint={s ? `${s.commissionPercent} % par mission` : ""} />
      </li>
    </ul>
  );
}

export default function AdminPayouts() {
  const { user } = useSession();
  const [tab, setTab] = useState("a_verser");
  const [query, setQuery] = useState("");
  const { data, error, loading, reload } = useLoad(() => api.adminPayouts(tab), [tab]);
  const [target, setTarget] = useState(null);
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [sheetError, setSheetError] = useState("");
  const [notice, setNotice] = useState("");
  const s = data?.summary;
  const needle = fold(query.trim());
  const items = (data?.items || []).filter(
    (p) => !needle || [p.provider?.fullName, p.orderReference, p.reference, p.orderLabel, p.provider?.payoutAccount].some((v) => fold(v).includes(needle)),
  );

  const open = (p) => {
    tap();
    setTarget(p);
    setRef("");
    setSheetError("");
  };

  const markPaid = async () => {
    setBusy(true);
    setSheetError("");
    try {
      await api.patchAdminPayout(target.id, { status: "verse", ...(ref.trim() ? { transactionRef: ref.trim() } : {}) });
      success();
      setNotice(`${cdf(target.amount)} versés à ${target.provider?.fullName || "le prestataire"}. Il est notifié.`);
      setTarget(null);
      setRef("");
      await reload({ silent: true });
    } catch (err) {
      setSheetError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Hero wide title="Versements" subtitle="Rémunérations dues aux prestataires après chaque mission terminée." user={user}>
        <Summary s={s} />
      </Hero>

      <Content wide>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <label className="flex h-12 items-center gap-2.5 rounded-2xl border border-ink-900/[0.08] bg-white px-4 shadow-[0_1px_2px_rgb(19_32_27/0.05)] focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-600/12 lg:min-w-0 lg:flex-1">
              <Search className="size-5 shrink-0 text-ink-600" aria-hidden="true" />
              <span className="sr-only">Rechercher un versement</span>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Prestataire, commande, référence…"
                className="h-full min-w-0 flex-1 bg-transparent text-[0.98rem] outline-none"
              />
            </label>
            <div className="lg:w-[26rem] lg:shrink-0">
              <Segmented
                value={tab}
                onChange={setTab}
                items={[
                  { value: "a_verser", label: "À verser", count: s?.dueCount },
                  { value: "verse", label: "Versés" },
                  { value: "annule", label: "Annulés" },
                ]}
              />
            </div>
          </div>
          <Alert tone="info">{notice}</Alert>
          <Alert>{error}</Alert>

          {loading ? (
            <Skeleton rows={3} />
          ) : !items.length ? (
            <Reveal className="rounded-[2rem] bg-white px-6 py-9 text-center shadow-card lg:rounded-2xl">
              <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
                <span className="absolute inset-0 rounded-full bg-leaf-100" />
                <span className="hero-shell relative grid size-11 place-items-center rounded-full text-white">
                  <Wallet className="size-5" strokeWidth={2.2} />
                </span>
              </span>
              <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">{query ? "Aucun résultat" : tab === "a_verser" ? "Rien à verser" : "Aucun versement"}</h2>
              <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">
                {query ? "Modifiez la recherche ou changez d’onglet." : "Un versement est créé à chaque mission terminée et chiffrée."}
              </p>
            </Reveal>
          ) : (
            <Reveal key={tab}>
              {/* Mobile : lignes compactes. */}
              <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card lg:hidden">
                {items.map((p) => {
                  const st = STATUS[p.status] || STATUS.a_verser;
                  return (
                    <li key={p.id} className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <Dot icon={st.icon} size="size-10" tone={st.dot} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[0.95rem] font-semibold text-brand-900">{p.provider?.fullName || "Prestataire"}</span>
                          <span className="block truncate text-[0.76rem] text-ink-600">
                            {p.orderLabel || "Mission"}
                            {p.orderReference ? `, ${p.orderReference}` : ""}, {shortDate(p.paidAt || p.createdAt)}
                          </span>
                          <span className="block truncate text-[0.76rem] text-ink-600">{accountOf(p) || "Compte de versement manquant"}</span>
                        </span>
                        <span className="shrink-0 text-right">
                          <span className="block text-[0.95rem] font-bold text-brand-900 tabular-nums">{cdf(p.amount)}</span>
                          <span className={`block text-[0.7rem] font-semibold ${st.text}`}>{st.label}</span>
                        </span>
                      </div>
                      {p.status === "a_verser" && (
                        <button type="button" onClick={() => open(p)} className="pressable mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-full bg-leaf-100 text-[0.85rem] font-semibold text-brand-700">
                          <CheckCircle2 className="size-4" aria-hidden="true" />
                          Marquer comme versé
                        </button>
                      )}
                      {p.status === "verse" && p.transactionRef && <p className="mt-2 text-[0.72rem] text-ink-600">Réf. transaction : {p.transactionRef}</p>}
                    </li>
                  );
                })}
              </ul>

              {/* Bureau : tableau. */}
              <div className="hidden overflow-hidden rounded-2xl border border-ink-900/[0.06] bg-white lg:block">
                <table className="w-full table-fixed text-left text-[0.88rem]">
                  <caption className="sr-only">Versements aux prestataires</caption>
                  <thead className="border-b border-ink-900/[0.07] bg-paper/60 text-[0.75rem] font-semibold text-ink-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">Prestataire</th>
                      <th scope="col" className="w-48 px-4 py-3">Mission</th>
                      <th scope="col" className="w-56 px-4 py-3">Compte de versement</th>
                      <th scope="col" className="w-28 px-4 py-3">Date</th>
                      <th scope="col" className="w-32 px-4 py-3 text-right">Montant</th>
                      <th scope="col" className="w-44 px-4 py-3 text-right">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-900/[0.05]">
                    {items.map((p) => {
                      const st = STATUS[p.status] || STATUS.a_verser;
                      return (
                        <tr key={p.id} className="transition-colors hover:bg-leaf-50/60">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <span className="hero-shell grid size-9 shrink-0 place-items-center rounded-lg text-[0.72rem] font-bold text-white" aria-hidden="true">
                                {initials(p.provider?.fullName || "")}
                              </span>
                              <span className="min-w-0">
                                <span className="block truncate font-semibold text-ink-900">{p.provider?.fullName || "—"}</span>
                                <span className="block truncate text-[0.75rem] text-ink-600">{p.reference}</span>
                              </span>
                            </div>
                          </td>
                          <td className="truncate px-4 py-3 text-ink-600">
                            {p.orderLabel || "—"}
                            {p.orderReference ? <span className="block text-[0.75rem]">{p.orderReference}</span> : null}
                          </td>
                          <td className="truncate px-4 py-3">{accountOf(p) || <span className="text-flame-500">Manquant</span>}</td>
                          <td className="px-4 py-3 text-ink-600">{shortDate(p.paidAt || p.createdAt)}</td>
                          <td className="px-4 py-3 text-right">
                            <span className="block font-bold tabular-nums text-ink-900">{cdf(p.amount)}</span>
                            {p.commission ? <span className="block text-[0.72rem] text-ink-600">commission {cdf(p.commission)}</span> : null}
                          </td>
                          <td className="px-4 py-3 text-right">
                            {p.status === "a_verser" ? (
                              <button type="button" onClick={() => open(p)} className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-700 px-3 text-[0.8rem] font-semibold text-white transition-colors hover:bg-brand-800">
                                <Check className="size-4" aria-hidden="true" />
                                Marquer versé
                              </button>
                            ) : (
                              <span className={`text-[0.8rem] font-semibold ${st.text}`}>
                                {st.label}
                                {p.transactionRef ? <span className="block text-[0.72rem] font-normal text-ink-600">{p.transactionRef}</span> : null}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Reveal>
          )}
        </div>
      </Content>

      <Sheet open={!!target} onClose={() => setTarget(null)} title="Confirmer le versement">
        {target && (
          <div className="flex flex-col gap-4">
            <div className="hero-shell rounded-2xl p-4 text-white">
              <p className="text-[0.8rem] text-white/75">Montant à verser</p>
              <p className="mt-1 text-[1.8rem] font-extrabold leading-none tabular-nums">{cdf(target.amount)}</p>
              <p className="mt-2 text-[0.85rem]">
                à <strong>{target.provider?.fullName || "le prestataire"}</strong>
              </p>
              <p className="text-[0.8rem] text-white/75">{accountOf(target) || "Compte de versement non renseigné"}</p>
            </div>
            <SoftField label="Référence de transaction (facultatif)" icon={Hash} value={ref} onChange={(e) => setRef(e.target.value)} />
            <p className="px-1 text-[0.78rem] text-ink-600">Le prestataire est notifié dès la confirmation.</p>
            <Alert>{sheetError}</Alert>
            <Button variant="solid" onClick={markPaid} loading={busy} icon={Check} iconAnim="icon-draw">
              Confirmer le versement
            </Button>
          </div>
        )}
      </Sheet>
    </>
  );
}
