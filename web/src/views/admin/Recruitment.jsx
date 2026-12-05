"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlarmClock, CalendarClock, ChevronRight, ClipboardCheck, Inbox, Lock, Percent, Search, Timer, UserPlus, X } from "lucide-react";
import { Alert, Badge, Content, Empty, Hero, Skeleton } from "@/app-ui/components/ui";
import { api } from "@/lib/api";
import { useAccess } from "@/app-ui/lib/access";
import { useLoad } from "@/app-ui/lib/useLoad";
import { useSession } from "@/app-ui/lib/session";
import { DOMAINS, domainOf, timeAgo } from "@/app-ui/lib/format";
import { tap } from "@/app-ui/lib/native";

export const STAGE_TONE = {
  submitted: "bg-flame-100 text-flame-500",
  screening: "bg-sun-400/25 text-ink-900",
  interview: "bg-sun-400/25 text-ink-900",
  kyc: "bg-sun-400/25 text-ink-900",
  academy: "bg-leaf-100 text-brand-700",
  validation: "bg-leaf-100 text-brand-700",
  activation: "bg-brand-700 text-white",
  available: "bg-brand-950 text-white",
  rejected: "bg-coral-100 text-coral-800",
};

const PERIODS = [
  { value: "", label: "Toutes les dates" },
  { value: "7", label: "7 derniers jours" },
  { value: "30", label: "30 derniers jours" },
  { value: "90", label: "3 derniers mois" },
  { value: "365", label: "12 derniers mois" },
];
const EMPTY_FILTERS = { stage: "active", domain: "", owner: "", since: "", stale: false };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Indicateur clé : valeur, libellé, précision ; cliquable quand il ouvre la vue correspondante. */
function Kpi({ icon: Icon, label, value, hint, tone = "text-brand-800", onClick, active = false }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      {...(onClick
        ? {
            type: "button",
            "aria-pressed": active,
            onClick: () => {
              tap();
              onClick();
            },
          }
        : {})}
      className={`flex min-w-0 flex-col rounded-[1.4rem] p-4 text-left shadow-card transition-colors ${
        active ? "bg-brand-800 text-white" : `bg-white ${onClick ? "hover:bg-leaf-50" : ""}`
      } ${onClick ? "app-pressable" : ""}`}
    >
      <span className={`flex items-center gap-2 text-[0.78rem] font-bold ${active ? "text-white/80" : "text-ink-600"}`}>
        <Icon className="size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
        <span className="truncate">{label}</span>
      </span>
      <span className={`mt-2 text-[1.9rem] font-extrabold leading-none tracking-tight ${active ? "text-white" : tone}`}>{value}</span>
      {hint && <span className={`mt-1.5 truncate text-xs ${active ? "text-white/75" : "text-ink-600"}`}>{hint}</span>}
    </Tag>
  );
}

function KpiRow({ kpis, filters, setFilters }) {
  if (!kpis) return <div className="h-[7.5rem] animate-pulse rounded-[1.4rem] bg-ink-900/[0.06]" aria-hidden="true" />;
  const newView = { ...EMPTY_FILTERS, stage: "all", since: "30" };
  const staleView = { ...EMPTY_FILTERS, stale: true };
  return (
    <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @5xl:grid-cols-6">
      <Kpi icon={Inbox} label="En cours" value={kpis.active} hint="dossiers dans le pipeline" active={same(filters, EMPTY_FILTERS)} onClick={() => setFilters(EMPTY_FILTERS)} />
      <Kpi icon={UserPlus} label="Nouvelles (30 j)" value={kpis.new30} hint="candidatures reçues" active={same(filters, newView)} onClick={() => setFilters(newView)} />
      <Kpi
        icon={AlarmClock}
        label="À relancer"
        value={kpis.stale}
        hint={`sans avancée depuis ${kpis.staleDays} j`}
        tone={kpis.stale ? "text-flame-500" : "text-brand-800"}
        active={same(filters, staleView)}
        onClick={() => setFilters(staleView)}
      />
      <Kpi icon={CalendarClock} label="Entretiens (7 j)" value={kpis.interviews7} hint="planifiés à venir" />
      <Kpi icon={Percent} label="Taux d’acceptation" value={kpis.conversion == null ? "—" : `${kpis.conversion} %`} hint="activés / dossiers tranchés" />
      <Kpi icon={Timer} label="Délai d’activation" value={kpis.avgDaysToActivation == null ? "—" : `${kpis.avgDaysToActivation} j`} hint="moyenne sur 6 mois" />
    </div>
  );
}

function Select({ label, value, onChange, options }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-[0.72rem] font-bold uppercase tracking-wide text-ink-600">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 min-w-0 rounded-xl border border-ink-900/10 bg-white px-3 text-sm font-semibold outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-700/15"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function AdminRecruitment() {
  const router = useRouter();
  const { user } = useSession();
  const { can, ready } = useAccess();
  const allowed = can("recruitment.view");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [team, setTeam] = useState([]);

  // Filtres transmis par lien (tableau de bord) : ?stage=…&since=…&stale=1&domain=…
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    if (![...p.keys()].length) return;
    setFilters({
      ...EMPTY_FILTERS,
      ...(p.get("stage") ? { stage: p.get("stage") } : {}),
      ...(p.get("since") ? { since: p.get("since") } : {}),
      ...(p.get("domain") ? { domain: p.get("domain") } : {}),
      stale: p.get("stale") === "1",
    });
  }, []);

  // Recherche côté serveur, après une courte pause de frappe.
  useEffect(() => {
    const t = setTimeout(() => setQ(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (allowed) api.recruitmentTeam().then((r) => setTeam(r.items)).catch(() => {});
  }, [allowed]);

  const key = JSON.stringify({ ...filters, q });
  const { data, error, loading, reload } = useLoad(
    () => (allowed ? api.recruitment({ ...filters, stale: filters.stale ? "1" : "", q }) : Promise.resolve(null)),
    [allowed, key],
  );

  useEffect(() => {
    // Les indicateurs suivent l'activité de l'équipe.
    const t = setInterval(() => reload({ silent: true }), 60_000);
    return () => clearInterval(t);
  }, [reload]);

  if (ready && !allowed) {
    return (
      <>
        <Hero title="Recrutement" user={user} />
        <Content>
          <Empty icon={Lock} title="Accès réservé">
            Votre profil ne donne pas accès au recrutement.
          </Empty>
        </Content>
      </>
    );
  }

  const items = data?.items || [];
  const counts = data?.counts || {};
  const stages = data?.stages || [];
  const set = (k) => (v) => setFilters((f) => ({ ...f, [k]: v }));
  const filtered = !same(filters, EMPTY_FILTERS) || Boolean(q);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const stageOptions = [
    { value: "active", label: `En cours (${data?.kpis?.active ?? 0})` },
    { value: "all", label: `Toutes (${total})` },
    ...stages.map((s, i) => ({ value: s.key, label: `${i + 1}. ${s.label} (${counts[s.key] || 0})` })),
    { value: "rejected", label: `Non retenues (${counts.rejected || 0})` },
  ];

  return (
    <>
      <Hero title="Recrutement" subtitle="De la candidature en ligne à la première mission." user={user} />
      <Content>
        <KpiRow kpis={data?.kpis} filters={filters} setFilters={setFilters} />

        <section className="mt-5 rounded-[1.4rem] bg-white p-4 shadow-card" aria-label="Filtres">
          <label className="flex h-11 items-center gap-2.5 rounded-xl border border-ink-900/10 bg-[#f6f7f5] px-3.5 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700/15">
            <Search className="size-5 shrink-0 text-ink-600" aria-hidden="true" />
            <span className="sr-only">Rechercher un candidat</span>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Nom, métier, téléphone, commune, référence…"
              className="h-full min-w-0 flex-1 bg-transparent text-[0.98rem] outline-none"
            />
          </label>
          <div className="mt-3 grid grid-cols-1 gap-3 @xl:grid-cols-2 @4xl:grid-cols-4">
            <Select label="Étape" value={filters.stage} onChange={(v) => setFilters((f) => ({ ...f, stage: v, stale: false }))} options={stageOptions} />
            <Select
              label="Pôle"
              value={filters.domain}
              onChange={set("domain")}
              options={[{ value: "", label: "Tous les pôles" }, ...Object.entries(DOMAINS).map(([value, d]) => ({ value, label: d.name }))]}
            />
            <Select
              label="Responsable"
              value={filters.owner}
              onChange={set("owner")}
              options={[
                { value: "", label: "Tous" },
                { value: "me", label: "Mes dossiers" },
                { value: "none", label: "Non attribués" },
                ...team.map((t) => ({ value: String(t.id), label: t.fullName })),
              ]}
            />
            <Select label="Candidature reçue" value={filters.since} onChange={set("since")} options={PERIODS} />
          </div>
          {filtered && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-ink-600" aria-live="polite">
                {loading ? "Recherche…" : `${items.length} résultat${items.length > 1 ? "s" : ""}`}
                {filters.stale ? ` · sans avancée depuis ${data?.kpis?.staleDays ?? 7} j` : ""}
              </span>
              <button
                type="button"
                onClick={() => {
                  tap();
                  setFilters(EMPTY_FILTERS);
                  setQuery("");
                }}
                className="flex items-center gap-1 font-bold text-brand-700"
              >
                <X className="size-4" aria-hidden="true" /> Réinitialiser
              </button>
            </div>
          )}
        </section>

        <div className="mt-5">
          <Alert>{error}</Alert>
          {(loading && !data) || !ready ? (
            <Skeleton rows={4} />
          ) : items.length ? (
            <div className={`overflow-hidden rounded-[1.4rem] bg-white shadow-card transition-opacity ${loading ? "opacity-60" : ""}`}>
              <table className="w-full table-fixed text-left text-sm">
                <caption className="sr-only">Candidatures</caption>
                <thead className="border-b border-ink-900/[0.07] text-xs font-bold uppercase tracking-wide text-ink-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Candidat</th>
                    <th scope="col" className="hidden w-36 px-4 py-3 @3xl:table-cell">Téléphone</th>
                    <th scope="col" className="hidden w-40 px-4 py-3 @4xl:table-cell">Responsable</th>
                    <th scope="col" className="hidden w-28 px-4 py-3 @2xl:table-cell">Depuis</th>
                    <th scope="col" className="w-44 px-4 py-3">Étape</th>
                    <th scope="col" className="w-10 py-3 pr-4"><span className="sr-only">Ouvrir</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-900/[0.06]">
                  {items.map((a) => {
                    const d = domainOf(a.provider?.domain, a.provider?.domain);
                    const Icon = d.icon;
                    const href = `/admin/recrutement/${a.id}`;
                    return (
                      <tr
                        key={a.id}
                        onClick={() => {
                          tap();
                          router.push(href);
                        }}
                        className="cursor-pointer transition-colors hover:bg-leaf-50"
                      >
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-leaf-100 text-brand-700" aria-hidden="true">
                              <Icon className="size-5" strokeWidth={1.9} />
                            </span>
                            <div className="min-w-0">
                              <Link
                                href={href}
                                onClick={(e) => e.stopPropagation()}
                                className="block truncate text-[0.98rem] font-extrabold tracking-tight outline-none focus-visible:underline"
                              >
                                {a.candidate.fullName || "—"}
                              </Link>
                              <span className="block truncate font-semibold text-brand-700">
                                {a.provider?.metier || d.name}
                                {a.candidate.commune ? <span className="font-medium text-ink-600"> · {a.candidate.commune}</span> : null}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @3xl:table-cell">{a.candidate.phone || "—"}</td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @4xl:table-cell">{a.owner?.fullName || "—"}</td>
                        <td className="hidden truncate px-4 py-3 text-ink-600 @2xl:table-cell">{timeAgo(a.stageChangedAt || a.createdAt)}</td>
                        <td className="px-4 py-3">
                          <Badge tone={STAGE_TONE[a.stage]}>
                            <span className="truncate">{a.stageLabel}</span>
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <ChevronRight className="ml-auto size-5 text-ink-600" aria-hidden="true" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty icon={ClipboardCheck} title={filtered ? "Aucun résultat" : "Aucune candidature en cours"}>
              {filtered ? "Modifiez ou réinitialisez les filtres." : "Les candidatures en ligne arrivent ici automatiquement."}
            </Empty>
          )}
        </div>
      </Content>
    </>
  );
}
