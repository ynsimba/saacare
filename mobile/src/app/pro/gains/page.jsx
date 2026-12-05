"use client";

import { useEffect, useState } from "react";
import { Banknote, Building2, CalendarDays, Check, CheckCircle2, ChevronRight, Clock, Hash, Smartphone, Wallet, X, XCircle } from "lucide-react";
import { Alert, Button, Content, Dot, Hero, KpiTile, Reveal, Sheet, Skeleton, SoftField } from "@/components/ui";
import { useSession } from "@/lib/session";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { cdf, shortDate } from "@/lib/format";
import { success, tap } from "@/lib/native";

const METHODS = [
  { value: "mobile_money", label: "Mobile Money", icon: Smartphone, field: "Numéro Mobile Money", type: "tel" },
  { value: "bank", label: "Virement bancaire", icon: Building2, field: "IBAN ou n° de compte", type: "text" },
  { value: "cash", label: "Espèces au bureau SaaCare", icon: Banknote, field: "Précision (facultatif)", type: "text" },
];
const methodOf = (v) => METHODS.find((m) => m.value === v) || METHODS[0];

const STATUS = {
  a_verser: { label: "À recevoir", icon: Clock, dot: "bg-flame-100 text-flame-500", text: "text-flame-500" },
  verse: { label: "Reçu", icon: CheckCircle2, dot: "bg-leaf-100 text-brand-700", text: "text-brand-700" },
  annule: { label: "Annulé", icon: XCircle, dot: "bg-ink-900/[0.06] text-ink-600", text: "text-coral-800" },
};
const dateOf = (p) => (p.status === "verse" && p.paidAt ? p.paidAt : p.createdAt);
const monthOf = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "Sans date");

/* Filtres de la liste, portés par les chiffres du solde. */
const thisMonth = (iso) => {
  if (!iso) return false;
  const d = new Date(iso);
  const n = new Date();
  return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
};
const FILTERS = {
  all: { title: "Tous les versements", test: () => true },
  a_verser: { title: "À recevoir", test: (p) => p.status === "a_verser" },
  month: { title: "Reçus ce mois-ci", test: (p) => p.status === "verse" && thisMonth(p.paidAt) },
  verse: { title: "Tous les versements reçus", test: (p) => p.status === "verse" },
  done: { title: "Missions terminées", test: (p) => p.status !== "annule" },
};

/** Bloc sombre : le solde à recevoir, puis les cumuls. Chaque chiffre filtre la liste. */
function Balance({ summary, filter, onFilter }) {
  const toggle = (key) => onFilter(filter === key ? "all" : key); // la tuile émet déjà le retour haptique
  const rows = [
    { key: "month", icon: CalendarDays, label: "Reçu ce mois-ci", value: cdf(summary.month || 0) },
    { key: "verse", icon: Banknote, label: "Total reçu", value: cdf(summary.total || 0) },
    { key: "done", icon: CheckCircle2, label: "Missions terminées", value: summary.completedMissions || 0, count: true },
  ];
  const pending = summary.pendingCount || 0;
  return (
    <Reveal as="section" aria-label="Solde">
      {/* Chaque tuile filtre la liste ; un second appui retire le filtre. */}
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4" role="group" aria-label="Filtrer les versements">
        <li className="col-span-2 min-w-0 lg:col-span-1">
          <KpiTile
            icon={Wallet}
            label="À recevoir de SaaCare"
            value={cdf(summary.pending || 0)}
            tone="primary"
            hint={pending ? `${pending} versement${pending > 1 ? "s" : ""} en attente` : "Aucun versement en attente"}
            onClick={() => toggle("a_verser")}
            selected={filter === "a_verser"}
          />
        </li>
        {rows.map(({ key, ...r }) => (
          <li key={key} className="min-w-0">
            <KpiTile {...r} onClick={() => toggle(key)} selected={filter === key} />
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

/** Compte de versement : là où SaaCare envoie l'argent. */
function PayoutAccount({ data, onEdit }) {
  const m = methodOf(data?.payoutMethod);
  const missing = !data?.payoutAccount && m.value !== "cash";
  return (
    <Reveal delay={80}>
      <button
        type="button"
        onClick={() => {
          tap();
          onEdit();
        }}
        className="pressable flex w-full items-center gap-3.5 rounded-[1.6rem] bg-white p-4 text-left shadow-card"
      >
        <Dot icon={m.icon} size="size-11" tone={missing ? "bg-flame-100 text-flame-500" : "bg-leaf-100 text-brand-700"} />
        <span className="min-w-0 flex-1">
          <span className="block text-[0.78rem] text-ink-600">{missing ? "Compte de versement manquant" : "Versé sur"}</span>
          <span className="block truncate text-[0.98rem] font-bold text-brand-900">
            {missing ? "Ajouter mon compte" : data?.payoutAccount ? `${m.label}, ${data.payoutAccount}` : m.label}
          </span>
        </span>
        <span className="flex items-center gap-0.5 text-[0.85rem] font-semibold text-brand-700">
          Modifier
          <ChevronRight className="size-4" aria-hidden="true" />
        </span>
      </button>
    </Reveal>
  );
}

/** Versements groupés par mois, chaque ligne avec le calcul (montant convenu moins commission). */
function PayoutList({ items }) {
  const groups = [];
  for (const p of items) {
    const key = monthOf(dateOf(p));
    const g = groups.at(-1);
    if (g && g.key === key) g.items.push(p);
    else groups.push({ key, items: [p] });
  }
  return groups.map((g, gi) => (
    <Reveal as="section" key={g.key} delay={gi * 80} aria-label={g.key}>
      <h2 className="mb-2 px-1 text-[0.9rem] font-bold capitalize text-brand-900">{g.key}</h2>
      <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
        {g.items.map((p) => {
          const st = STATUS[p.status] || STATUS.a_verser;
          const gross = p.grossAmount ?? p.amount + (p.commission || 0);
          const cancelled = p.status === "annule";
          return (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3.5">
              <Dot icon={st.icon} size="size-10" tone={st.dot} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.95rem] font-semibold text-brand-900">{p.orderLabel || "Versement"}</span>
                <span className="block truncate text-[0.76rem] text-ink-600">
                  {p.status === "verse" && p.paidAt ? `Reçu le ${shortDate(p.paidAt)}` : shortDate(p.createdAt)}
                </span>
                {p.commission ? (
                  <span className="block truncate text-[0.72rem] text-ink-600">
                    {cdf(gross)} moins {cdf(p.commission)} de commission
                  </span>
                ) : null}
              </span>
              <span className="shrink-0 text-right">
                <span className={`block text-[0.95rem] font-bold tabular-nums ${cancelled ? "text-ink-600 line-through" : "text-brand-900"}`}>{cdf(p.amount)}</span>
                <span className={`block text-[0.72rem] font-semibold ${st.text}`}>{st.label}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Reveal>
  ));
}

const EMPTY = {
  all: "Terminez une mission : son versement, montant convenu moins la commission SaaCare, apparaîtra ici.",
  a_verser: "Rien en attente : tous vos versements ont été reçus.",
  verse: "Aucun versement reçu pour l’instant.",
  month: "Aucun versement reçu ce mois-ci.",
  done: "Aucune mission terminée pour l’instant.",
};

export default function Gains() {
  const { user } = useSession();
  const { data, error, loading, reload } = useLoad(() => api.proGains());
  const [tab, setTab] = useState("all");
  const [sheet, setSheet] = useState(false);
  const [account, setAccount] = useState({ payoutMethod: "mobile_money", payoutAccount: "" });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    if (data) setAccount({ payoutMethod: data.payoutMethod || "mobile_money", payoutAccount: data.payoutAccount || "" });
  }, [data]);

  const s = data?.summary;
  const items = (data?.items || []).filter(FILTERS[tab].test).sort((a, b) => new Date(dateOf(b)) - new Date(dateOf(a)));
  const chosen = methodOf(account.payoutMethod);

  const save = async () => {
    setSaving(true);
    setSaveError("");
    try {
      await api.updateProProfile({ payoutMethod: account.payoutMethod, payoutAccount: account.payoutAccount.trim() || null });
      success();
      setSheet(false);
      await reload({ silent: true });
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Hero title="Mes gains" subtitle="Vos versements SaaCare, mission par mission." user={user} />

      <Content>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-8">
            {s ? <Balance summary={s} filter={tab} onFilter={setTab} /> : loading ? <Skeleton rows={1} /> : null}
            {data && <PayoutAccount data={data} onEdit={() => setSheet(true)} />}
          </div>

          <div className="flex min-w-0 flex-col gap-5">
            <div className="flex items-baseline justify-between gap-3 px-1" aria-live="polite">
              <h2 className="text-[1.1rem] font-bold text-brand-900">{FILTERS[tab].title}</h2>
              {tab !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    tap();
                    setTab("all");
                  }}
                  className="inline-flex items-center gap-1 text-[0.85rem] font-semibold text-brand-700"
                >
                  <X className="size-4" aria-hidden="true" />
                  Tout afficher
                </button>
              )}
            </div>
            <Alert>{error}</Alert>
            <div key={tab} className="flex flex-col gap-6">
              {loading ? (
                <Skeleton rows={3} />
              ) : items.length ? (
                <PayoutList items={items} />
              ) : (
                <Reveal className="rounded-[2rem] bg-white px-6 py-9 text-center shadow-card">
                  <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
                    <span className="absolute inset-0 rounded-full bg-leaf-100" />
                    <span className="hero-shell relative grid size-11 place-items-center rounded-full text-white">
                      <Wallet className="size-5" strokeWidth={2.2} />
                    </span>
                  </span>
                  <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">Aucun versement</h2>
                  <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">{EMPTY[tab]}</p>
                </Reveal>
              )}
            </div>
          </div>
        </div>
      </Content>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Où recevoir vos paiements">
        <div className="flex flex-col gap-4">
          <div role="radiogroup" aria-label="Méthode de versement" className="flex flex-col gap-2.5">
            {METHODS.map((m) => {
              const on = account.payoutMethod === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => {
                    tap();
                    setAccount((a) => ({ ...a, payoutMethod: m.value }));
                  }}
                  className={`pressable flex items-center gap-3 rounded-2xl p-3.5 text-left transition-colors ${
                    on ? "bg-white shadow-card ring-2 ring-brand-700" : "bg-white/70 ring-1 ring-ink-900/10"
                  }`}
                >
                  <Dot icon={m.icon} size="size-10" tone={on ? "hero-shell text-white" : "bg-leaf-100 text-brand-700"} />
                  <span className="flex-1 text-[0.95rem] font-semibold text-brand-900">{m.label}</span>
                  <span className={`grid size-6 place-items-center rounded-full ${on ? "bg-brand-700 text-white" : "border-2 border-ink-900/15"}`} aria-hidden="true">
                    {on && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
          <SoftField
            label={chosen.field}
            icon={chosen.value === "mobile_money" ? Smartphone : Hash}
            type={chosen.type}
            value={account.payoutAccount}
            onChange={(e) => setAccount((a) => ({ ...a, payoutAccount: e.target.value }))}
          />
          <Alert>{saveError}</Alert>
          <Button variant="solid" onClick={save} loading={saving} icon={Check} iconAnim="icon-draw">
            Enregistrer
          </Button>
        </div>
      </Sheet>
    </>
  );
}
