"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useState } from "react";
import { Alert, Content, Hero, KpiTile, Reveal, Segmented, Skeleton } from "@/components/ui";
import { Banknote, CircleCheck, ClipboardList, Percent, ShieldCheck, Star, Users, Wallet } from "lucide-react";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { cdf, domainOf, ORDER_STATUS, shortDate } from "@/lib/format";

const ROLE_LABEL = { client: "Clients", prestataire: "Prestataires", admin: "Équipe" };
const PROVIDER_LABEL = { approved: "Validés", pending: "En attente", suspended: "Suspendus", rejected: "Refusés", banned: "Bannis" };

function Panel({ title, children, className = "" }) {
  return (
    <Reveal as="section" aria-label={title} className={`rounded-[1.6rem] bg-white p-5 shadow-card lg:rounded-2xl lg:border lg:border-ink-900/[0.06] lg:shadow-none ${className}`}>
      <h2 className="mb-4 text-[0.95rem] font-bold text-brand-900">{title}</h2>
      {children}
    </Reveal>
  );
}

/** Histogramme d'une série journalière ; valeur au survol. */
/* Palette SaaCare : vert profond, feuille, flamme, soleil, ardoise (ordre fixe, jamais recyclé). */
const PALETTE = ["#0b4d3a", "#1fa67a", "#f15a24", "#f5b82e", "#5b6b66", "#8fd3b6", "#c0451a"];
const AXIS = { fontSize: 11, fill: "#5f6b68" };

function ChartTip({ active, payload, label, format = (v) => v, labelFormat = (l) => l }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-ink-900/10 bg-white px-3 py-2 text-[0.78rem] shadow-card">
      {label != null && <p className="font-semibold text-ink-900">{labelFormat(label)}</p>}
      {payload.map((p) => (
        <p key={p.dataKey || p.name} className="flex items-center gap-1.5 text-ink-600">
          <span className="size-2 rounded-full" style={{ background: p.color || p.payload?.fill }} aria-hidden="true" />
          {p.name} : <strong className="text-ink-900">{format(p.value)}</strong>
        </p>
      ))}
    </div>
  );
}

/** Série journalière en aire (Recharts) : total en tête, infobulle au survol, animation à l'apparition. */
function Bars({ series, value, format = (v) => v, label = "Valeur", color = PALETTE[0] }) {
  const data = series.map((d) => ({ day: d.day, v: value(d) }));
  const total = data.reduce((s, d) => s + d.v, 0);
  const id = `g-${label.replace(/\W/g, "")}`;
  return (
    <div>
      <p className="text-[1.6rem] font-extrabold leading-none text-brand-900 tabular-nums">{format(total)}</p>
      <div className="mt-4 h-48" role="img" aria-label={`${label} : total ${format(total)}`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.35} />
                <stop offset="100%" stopColor={color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e6e8e4" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="day" tickFormatter={shortDate} tick={AXIS} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={56} tickFormatter={(v) => (v >= 1000 ? `${Math.round(v / 1000)}k` : v)} />
            <Tooltip content={<ChartTip format={format} labelFormat={shortDate} />} cursor={{ stroke: color, strokeOpacity: 0.25 }} />
            <Area type="monotone" dataKey="v" name={label} stroke={color} strokeWidth={2} fill={`url(#${id})`} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Répartition : donut avec légende (≤ 5 catégories) ou barres horizontales (au-delà). */
function Breakdown({ rows }) {
  const total = rows.reduce((s, r) => s + r.value, 0);
  if (!rows.length || !total) return <p className="text-[0.88rem] text-ink-600">Pas encore de données.</p>;
  const data = rows.map((r, i) => ({ ...r, fill: PALETTE[i % PALETTE.length] }));
  if (rows.length <= 5) {
    return (
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative h-44 w-44 shrink-0" role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(", ")}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="label" innerRadius="62%" outerRadius="100%" paddingAngle={2} stroke="#fff" strokeWidth={2}>
                {data.map((d) => (
                  <Cell key={d.label} fill={d.fill} />
                ))}
              </Pie>
              <Tooltip content={<ChartTip />} />
            </PieChart>
          </ResponsiveContainer>
          <span className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <span>
              <span className="block text-[1.4rem] font-extrabold leading-none text-brand-900 tabular-nums">{total}</span>
              <span className="text-[0.7rem] text-ink-600">au total</span>
            </span>
          </span>
        </div>
        <ul className="flex w-full flex-col gap-2">
          {data.map((d) => (
            <li key={d.label} className="flex items-center gap-2.5 text-[0.84rem]">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: d.fill }} aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-ink-900">{d.label}</span>
              <span className="font-bold tabular-nums">{d.value}</span>
              <span className="w-10 text-right text-[0.75rem] text-ink-600">{Math.round((d.value / total) * 100)} %</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <div style={{ height: Math.max(160, data.length * 34) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="label" width={110} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip content={<ChartTip />} cursor={{ fill: "#eef6ef" }} />
          <Bar dataKey="value" name="Commandes" radius={[0, 6, 6, 0]} barSize={18} label={{ position: "right", fontSize: 11, fill: "#13201b" }}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}


export default function AdminStats() {
  const { user } = useSession();
  const dash = useLoad(() => api.adminDashboard());
  const stats = useLoad(() => (user?.isSuperAdmin ? api.adminStats() : Promise.resolve(null)), [user?.isSuperAdmin]);
  const [range, setRange] = useState("30");
  const k = dash.data?.kpis;
  const series = (dash.data?.series || []).slice(-Number(range));
  const byStatus = Object.entries(dash.data?.ordersByStatus || {}).map(([s, n]) => ({ label: ORDER_STATUS[s]?.label || s, value: n })).sort((a, b) => b.value - a.value);
  const byDomain = Object.entries(dash.data?.ordersByDomain || {}).map(([d, n]) => ({ label: domainOf(d, d).name || d, value: n })).sort((a, b) => b.value - a.value);
  const s = stats.data;
  const done = dash.data?.ordersByStatus?.terminee || 0;
  const completion = k?.ordersTotal ? Math.round((done / k.ordersTotal) * 100) : 0;

  const pending = k?.providersPending ?? 0;
  const rating = k?.averageRating != null ? Number(k.averageRating) : null;
  const kpis = [
    { icon: Banknote, label: "Chiffre encaissé", value: cdf(k?.revenue), tone: "primary", hint: "Paiements clients reçus" },
    { icon: Percent, label: "Commission perçue", value: cdf(k?.commissionEarned), hint: "Part SaaCare" },
    { icon: ClipboardList, label: "Commandes", value: k?.ordersTotal ?? "…", count: true, hint: `${k?.ordersOpen ?? 0} ouvertes`, href: "/admin/commandes/" },
    { icon: CircleCheck, label: "Missions terminées", value: k ? `${completion} %` : "…", hint: `${done} sur ${k?.ordersTotal ?? 0} commandes` },
    { icon: Users, label: "Clients", value: k?.clients ?? "…", count: true, hint: "Comptes clients" },
    {
      icon: ShieldCheck,
      label: "Prestataires validés",
      value: k?.providersApproved ?? "…",
      count: true,
      hint: pending ? `${pending} dossier${pending > 1 ? "s" : ""} à valider` : "Aucun dossier en attente",
      hintTone: pending ? "alert" : "muted",
      href: "/admin/prestataires/",
    },
    {
      icon: Star,
      label: "Note moyenne",
      value: rating != null ? `${String(rating).replace(".", ",")} / 5` : "–",
      tone: rating != null && rating < 4 ? "alert" : "default",
      hint: `${k?.reviewsCount ?? 0} avis`,
      href: "/admin/avis/",
    },
    { icon: Wallet, label: "Versé aux prestataires", value: cdf(k?.payoutsPaid), hint: "Versements effectués", href: "/admin/versements/" },
  ];

  return (
    <>
      <Hero title="Statistiques" subtitle="Activité, revenus et qualité de service de la plateforme." user={user} />
      <Content>
        <Alert>{dash.error}</Alert>
        {dash.loading ? (
          <Skeleton rows={4} />
        ) : (
          <div className="flex flex-col gap-5">
            <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4">
              {kpis.map(({ label, ...x }) => (
                <li key={label} className="min-w-0">
                  <KpiTile label={label} {...x} />
                </li>
              ))}
            </ul>

            <div className="lg:w-72">
              <Segmented
                value={range}
                onChange={setRange}
                items={[
                  { value: "7", label: "7 jours" },
                  { value: "14", label: "14 jours" },
                  { value: "30", label: "30 jours" },
                ]}
              />
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title={`Commandes reçues (${range} jours)`}>
                <Bars series={series} value={(d) => d.orders} label="Commandes" />
              </Panel>
              <Panel title={`Encaissements (${range} jours)`}>
                <Bars series={series} value={(d) => d.revenue} format={cdf} label="Encaissements" color="#1fa67a" />
              </Panel>
              <Panel title="Commandes par service">
                <Breakdown rows={byDomain} />
              </Panel>
              <Panel title="Commandes par statut">
                <Breakdown rows={byStatus} />
              </Panel>
              {s && (
                <>
                  <Panel title="Utilisateurs par rôle">
                    <Breakdown rows={Object.entries(s.usersByRole || {}).map(([r, n]) => ({ label: ROLE_LABEL[r] || r, value: n }))} />
                  </Panel>
                  <Panel title="Prestataires par statut">
                    <Breakdown rows={Object.entries(s.providersByStatus || {}).map(([r, n]) => ({ label: PROVIDER_LABEL[r] || r, value: n }))} />
                  </Panel>
                  <Panel title="Activité des 7 derniers jours" className="lg:col-span-2">
                    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
                      {(s.kpis || []).map((x) => (
                        <li key={x.label} className="min-w-0">
                          <KpiTile size="sm" label={x.label} value={x.label.startsWith("CA") ? cdf(x.value) : x.value} count={!x.label.startsWith("CA")} />
                        </li>
                      ))}
                    </ul>
                  </Panel>
                </>
              )}
            </div>
          </div>
        )}
      </Content>
    </>
  );
}
