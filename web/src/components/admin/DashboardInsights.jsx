"use client";

import { useMemo, useState } from "react";
import { Link } from "@/lib/router";
import { Banknote, ClipboardList, Percent, Star, Wallet } from "lucide-react";
import { ArrowHint, DeskHeading, DeskWidget } from "./DeskUI";

const STATUS_LABELS = {
  nouvelle: "Nouvelles",
  proposee: "Proposées",
  assignee: "Assignées",
  confirmee: "Confirmées",
  en_cours: "En cours",
  terminee: "Terminées",
  annulee: "Annulées",
};

const STATUS_COLORS = {
  nouvelle: "bg-desk-butter-strong",
  proposee: "bg-[#c9b8f0]",
  assignee: "bg-[#9fd6c9]",
  confirmee: "bg-[#7cc4b2]",
  en_cours: "bg-[#f3b9d6]",
  terminee: "bg-desk-ink",
  annulee: "bg-desk-ink/25",
};

const cdf = (n) =>
  new Intl.NumberFormat("fr-CD", { style: "currency", currency: "CDF", notation: n >= 1_000_000 ? "compact" : "standard", maximumFractionDigits: n >= 1_000_000 ? 1 : 0 }).format(n || 0);

function shortDay(day) {
  const [, m, d] = day.split("-");
  return `${Number(d)}/${Number(m)}`;
}

/** Courbe 30 jours : barres = commandes, ligne = encaissements. SVG pur, sans dépendance. */
function ActivityChart({ series }) {
  const [hover, setHover] = useState(null);
  const W = 600;
  const H = 180;
  const pad = { top: 12, bottom: 22, left: 4, right: 4 };
  const innerH = H - pad.top - pad.bottom;
  const step = (W - pad.left - pad.right) / Math.max(series.length, 1);
  const maxOrders = Math.max(1, ...series.map((s) => s.orders));
  const maxRevenue = Math.max(1, ...series.map((s) => s.revenue));

  const line = series
    .map((s, i) => {
      const x = pad.left + step * i + step / 2;
      const y = pad.top + innerH - (s.revenue / maxRevenue) * innerH;
      return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const active = hover != null ? series[hover] : null;
  const totals = useMemo(
    () => series.reduce((acc, s) => ({ orders: acc.orders + s.orders, revenue: acc.revenue + s.revenue }), { orders: 0, revenue: 0 }),
    [series],
  );

  return (
    <div className="rounded-3xl bg-white p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-desk-ink">Activité — 30 derniers jours</p>
          <p className="mt-0.5 text-xs text-desk-ink/55" aria-live="polite">
            {active
              ? `${shortDay(active.day)} : ${active.orders} commande(s) · ${cdf(active.revenue)} encaissés`
              : `${totals.orders} commande(s) · ${cdf(totals.revenue)} encaissés`}
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs text-desk-ink/60">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm bg-[#9fd6c9]" aria-hidden="true" /> Commandes
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded bg-desk-ink" aria-hidden="true" /> Encaissements
          </span>
        </div>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 h-44 w-full"
        preserveAspectRatio="none"
        role="img"
        aria-label={`Graphique : ${totals.orders} commandes et ${cdf(totals.revenue)} encaissés sur 30 jours`}
        onMouseLeave={() => setHover(null)}
      >
        {[0.25, 0.5, 0.75, 1].map((t) => (
          <line key={t} x1={pad.left} x2={W - pad.right} y1={pad.top + innerH * (1 - t)} y2={pad.top + innerH * (1 - t)} stroke="currentColor" className="text-desk-ink/8" strokeDasharray="3 4" />
        ))}
        {series.map((s, i) => {
          const h = (s.orders / maxOrders) * innerH;
          const x = pad.left + step * i;
          return (
            <g key={s.day} onMouseEnter={() => setHover(i)}>
              <rect x={x} y={pad.top} width={step} height={innerH} fill="transparent" />
              <rect
                x={x + step * 0.18}
                y={pad.top + innerH - h}
                width={step * 0.64}
                height={Math.max(h, s.orders ? 2 : 0)}
                rx={3}
                className={hover === i ? "fill-desk-ink/70" : "fill-[#9fd6c9]"}
              />
              {i % 5 === 0 && (
                <text x={x + step / 2} y={H - 6} textAnchor="middle" className="fill-desk-ink/45 text-[10px]">
                  {shortDay(s.day)}
                </text>
              )}
            </g>
          );
        })}
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" className="pointer-events-none text-desk-ink" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function StatusBreakdown({ byStatus }) {
  const entries = Object.entries(STATUS_LABELS)
    .map(([key, label]) => ({ key, label, value: byStatus?.[key] || 0 }))
    .filter((e) => e.value > 0);
  const total = entries.reduce((s, e) => s + e.value, 0);

  return (
    <div className="rounded-3xl bg-white p-4 sm:p-5">
      <p className="text-sm font-semibold text-desk-ink">Commandes par statut</p>
      {total ? (
        <>
          <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-desk-canvas" aria-hidden="true">
            {entries.map((e) => (
              <span key={e.key} className={STATUS_COLORS[e.key]} style={{ width: `${(e.value / total) * 100}%` }} />
            ))}
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {entries.map((e) => (
              <li key={e.key} className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-desk-ink/70">
                  <span className={`size-2.5 rounded-full ${STATUS_COLORS[e.key]}`} aria-hidden="true" />
                  {e.label}
                </span>
                <span className="font-semibold tabular-nums text-desk-ink">{e.value}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-3 text-sm text-desk-ink/55">Aucune commande pour l’instant.</p>
      )}
    </div>
  );
}

/** Bloc « pilotage » du tableau de bord : finances, file d'attente, activité. */
export default function DashboardInsights({ data }) {
  if (!data?.kpis) return null;
  const k = data.kpis;

  const tiles = [
    { label: "Encaissé", value: cdf(k.revenue), hint: `${k.pendingPayments} paiement(s) en attente`, icon: Banknote, to: "/admin/paiements", tone: "mint" },
    { label: "À verser", value: cdf(k.payoutsDue), hint: `${k.payoutsDueCount} versement(s) prestataires`, icon: Wallet, to: "/admin/versements", tone: "butter" },
    { label: "Commission", value: cdf(k.commissionEarned), hint: `${cdf(k.payoutsPaid)} déjà versés`, icon: Percent, to: "/admin/versements", tone: "lilac" },
    { label: "Note moyenne", value: k.averageRating != null ? `${k.averageRating.toFixed(1)} / 5` : "—", hint: `${k.reviewsCount} avis publiés`, icon: Star, to: "/admin/avis", tone: "pink" },
  ];

  return (
    <section>
      <DeskHeading
        action={
          k.ordersToAssign > 0 && (
            <Link to="/admin/commandes" className="inline-flex items-center gap-1.5 rounded-full bg-desk-ink px-3 py-1.5 text-xs font-semibold text-white">
              <ClipboardList className="size-3.5" aria-hidden="true" />
              {k.ordersToAssign} commande(s) à assigner
            </Link>
          )
        }
      >
        Pilotage
      </DeskHeading>
      <div className="stagger-in mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, hint, icon: Icon, to, tone }) => (
          <DeskWidget key={label} to={to} tone={tone} label={`Voir : ${label}`}>
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
              <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
              {label}
            </p>
            <p className="mt-3 truncate text-2xl font-semibold leading-none tracking-tight tabular-nums">{value}</p>
            <div className="mt-2 flex items-end justify-between gap-2">
              <p className="text-xs text-desk-ink/60">{hint}</p>
              <ArrowHint size="sm" />
            </div>
          </DeskWidget>
        ))}
      </div>
      <div className="mt-4 grid gap-4 2xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ActivityChart series={data.series || []} />
        <StatusBreakdown byStatus={data.ordersByStatus} />
      </div>
    </section>
  );
}
