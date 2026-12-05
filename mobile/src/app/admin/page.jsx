"use client";

import Link from "next/link";
import { BadgeCheck, Banknote, BarChart3, ChevronRight, ClipboardList, Hourglass, Navigation, Percent, Settings, ShieldCheck, Star, UserCog, Users, Wallet } from "lucide-react";
import { Alert, Content, Dot, Hero, KpiTile, Reveal, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { ORDER_STATUS, cdf, domainOf, firstName, shortDate, timeAgo } from "@/lib/format";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { tap } from "@/lib/native";

/** Ce que l'équipe doit traiter maintenant : chaque ligne mène à l'écran concerné. */
function TodoCard({ k }) {
  const rows = [
    { icon: ClipboardList, label: "Commandes à assigner", value: k?.ordersToAssign, href: "/admin/commandes/" },
    { icon: Hourglass, label: "En attente du prestataire", value: k?.offersPending, href: "/admin/commandes/" },
    { icon: ShieldCheck, label: "Dossiers à valider", value: k?.providersPending, href: "/admin/prestataires/" },
    { icon: Wallet, label: "Versements dus", value: k?.payoutsDueCount, extra: k?.payoutsDue ? cdf(k.payoutsDue) : "", href: "/admin/versements/" },
  ];
  return (
    <div>
      <h2 className="mb-4 text-[1rem] font-bold text-brand-900">À traiter maintenant</h2>
      {/* Tuiles KPI : 2 × 2 sur mobile, 4 colonnes sur bureau. Orange seulement s'il y a quelque chose à traiter. */}
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-4">
        {rows.map((r) => {
          const hot = r.value > 0;
          return (
            <li key={r.label} className="min-w-0">
              <KpiTile
                icon={r.icon}
                label={r.label}
                value={r.value == null ? "…" : Number(r.value)}
                count
                tone={hot ? "alert" : "default"}
                hint={r.extra || (hot ? "À traiter" : "Rien en attente")}
                hintTone={hot ? "alert" : "muted"}
                href={r.href}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function statusOf(o) {
  if (o.status === "proposee") return { label: "Attend le prestataire", text: "text-flame-500" };
  if (o.status === "nouvelle") return { label: "À assigner", text: "text-flame-500" };
  if (o.status === "annulee") return { label: "Annulée", text: "text-coral-800" };
  return { label: ORDER_STATUS[o.status]?.label || o.status, text: "text-brand-700" };
}

function RecentOrders({ orders }) {
  return (
    <Reveal as="section" aria-label="Commandes récentes" className="flex h-full flex-col">
      <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[1.1rem] font-bold text-brand-900">Commandes récentes</h2>
        <Link href="/admin/commandes/" onClick={() => tap()} className="text-[0.85rem] font-semibold text-brand-700">
          Tout voir
        </Link>
      </div>
      {orders.length ? (
        <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card lg:flex-1">
          {orders.slice(0, 5).map((o) => {
            const d = domainOf(o.domain, o.domain);
            const st = statusOf(o);
            return (
              <li key={o.id}>
                <Link href={`/admin/commande/?id=${o.id}`} onClick={() => tap()} className="pressable flex items-center gap-3 px-4 py-3.5">
                  <Dot icon={d.icon} size="size-10" tone={["nouvelle", "proposee"].includes(o.status) ? "bg-flame-100 text-flame-500" : "bg-leaf-100 text-brand-700"} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.95rem] font-semibold text-brand-900">{o.metier || d.name}</span>
                    <span className="block truncate text-[0.78rem] text-ink-600">
                      {o.client?.fullName || "Client"}
                      {o.provider?.fullName ? ` → ${o.provider.fullName}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={`block text-[0.72rem] font-semibold ${st.text}`}>{st.label}</span>
                    <span className="block text-[0.7rem] text-ink-600">{o.createdAt ? timeAgo(o.createdAt) : ""}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-[1.6rem] bg-white p-5 text-[0.9rem] text-ink-600 shadow-card">Aucune commande pour le moment.</p>
      )}
    </Reveal>
  );
}

/** Histogramme des commandes sur 14 jours. */
function OrdersChart({ series = [] }) {
  const data = series.slice(-14).map((d) => ({ day: d.day, v: d.orders }));
  const total = data.reduce((s, d) => s + d.v, 0);
  return (
    <div className="rounded-[1.6rem] bg-white p-5 shadow-card lg:rounded-2xl lg:border lg:border-ink-900/[0.06] lg:shadow-none">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[0.9rem] font-semibold text-ink-600">Commandes sur 14 jours</p>
        <p className="text-[1.6rem] font-extrabold leading-none text-brand-900 tabular-nums">{total}</p>
      </div>
      <div className="mt-4 h-40" role="img" aria-label={`${total} commandes sur 14 jours`}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 6, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id="adminOrders" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0b4d3a" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#0b4d3a" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="#e6e8e4" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="day" tickFormatter={shortDate} tick={{ fontSize: 11, fill: "#5f6b68" }} tickLine={false} axisLine={false} minTickGap={24} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#5f6b68" }} tickLine={false} axisLine={false} width={40} />
            <Tooltip formatter={(v) => [v, "Commandes"]} labelFormatter={shortDate} contentStyle={{ borderRadius: 12, border: "1px solid #e6e8e4", fontSize: 12 }} />
            <Area type="monotone" dataKey="v" stroke="#0b4d3a" strokeWidth={2} fill="url(#adminOrders)" activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}


function StatusBreakdown({ counts = {} }) {
  const entries = Object.entries(ORDER_STATUS).map(([k, v]) => [k, v, counts[k] || 0]);
  const total = entries.reduce((s, [, , n]) => s + n, 0) || 1;
  return (
    <div className="rounded-[1.6rem] bg-white p-5 shadow-card">
      <p className="text-[0.9rem] font-semibold text-ink-600">Commandes par statut</p>
      <ul className="mt-4 flex flex-col gap-2.5">
        {entries.map(([k, v, n]) => (
          <li key={k} className="flex items-center gap-3 text-[0.82rem]">
            <span className="w-28 shrink-0 font-medium text-ink-900">{v.label}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper">
              <span className="hero-shell block h-full rounded-full" style={{ width: `${(n / total) * 100}%` }} />
            </span>
            <span className="w-7 text-right font-bold tabular-nums">{n}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Bloc sombre : les chiffres clés de la plateforme. */
function KeyFigures({ k }) {
  const rows = [
    { icon: Banknote, label: "Encaissé", value: cdf(k?.revenue) },
    { icon: Percent, label: "Commission", value: cdf(k?.commissionEarned) },
    { icon: Wallet, label: "Versé aux prestataires", value: cdf(k?.payoutsPaid), href: "/admin/versements/" },
    { icon: ClipboardList, label: "Commandes", value: k?.ordersTotal ?? "…", count: true, href: "/admin/commandes/" },
    { icon: Users, label: "Clients", value: k?.clients ?? "…", count: true },
    { icon: ShieldCheck, label: "Prestataires validés", value: k?.providersApproved ?? "…", count: true, href: "/admin/prestataires/" },
  ];
  return (
    <Reveal as="aside" delay={80} className="hero-shell h-full rounded-[2rem] p-6 text-white">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.2rem] font-bold">Chiffres clés</h2>
        {k?.averageRating != null && (
          <Link href="/admin/avis/" onClick={() => tap()} className="inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1.5 text-[0.82rem] font-semibold ring-1 ring-white/15">
            <Star className="size-4 fill-sun-400 text-sun-400" aria-hidden="true" />
            {String(k.averageRating).replace(".", ",")} ({k.reviewsCount})
          </Link>
        )}
      </div>
      <ul className="mt-5 grid grid-cols-2 gap-2.5">
        {rows.map(({ label, ...r }) => (
          <li key={label} className="min-w-0">
            <KpiTile size="sm" tone="glass" label={label} {...r} />
          </li>
        ))}
      </ul>
    </Reveal>
  );
}

export default function AdminHome() {
  const { user } = useSession();
  const dash = useLoad(() => api.adminDashboard());
  const k = dash.data?.kpis;
  const subtitle = k ? `${k.ordersOpen} commande${k.ordersOpen > 1 ? "s" : ""} ouverte${k.ordersOpen > 1 ? "s" : ""}` : " ";

  return (
    <>
      <Hero eyebrow={`Bonjour, ${firstName(user?.fullName)}`} title="Administration" subtitle={subtitle} user={user}>
        {dash.loading ? <Skeleton rows={1} /> : <TodoCard k={k} />}
      </Hero>

      <Content>
        <Alert>{dash.error}</Alert>
        {dash.loading ? (
          <Skeleton rows={3} />
        ) : (
          <>
          {/* Même hauteur : commandes récentes et chiffres clés sur une rangée. */}
          <div className="mb-8 grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-stretch">
            <RecentOrders orders={dash.data?.recentOrders || []} />
            <KeyFigures k={k} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
            <div className="flex min-w-0 flex-col gap-7">
              {k?.liveTrips > 0 && (
                <Reveal>
                  <Link href="/admin/commandes/" onClick={() => tap()} className="pressable flex items-center gap-3.5 rounded-[1.8rem] bg-leaf-100 p-4">
                    <span className="hero-shell relative grid size-12 shrink-0 place-items-center rounded-full text-white">
                      <Navigation className="icon-fly size-5" aria-hidden="true" />
                      <span className="absolute right-0.5 top-0.5 size-2.5 rounded-full bg-flame-500" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-brand-900">
                        {k.liveTrips} prestataire{k.liveTrips > 1 ? "s" : ""} en route
                      </span>
                      <span className="block text-[0.82rem] text-brand-800/80">Trajets suivis en direct par les clients.</span>
                    </span>
                    <ChevronRight className="size-5 text-brand-700" aria-hidden="true" />
                  </Link>
                </Reveal>
              )}

              

              <Reveal as="section" aria-label="Activité">
                <h2 className="mb-2 flex items-center gap-2 px-1 text-[1.1rem] font-bold text-brand-900">
                  <BarChart3 className="size-5 text-brand-700" aria-hidden="true" />
                  Activité
                </h2>
                <div className="flex flex-col gap-4">
                  <OrdersChart series={dash.data?.series} />
                  <StatusBreakdown counts={dash.data?.ordersByStatus} />
                </div>
              </Reveal>
            </div>

            <div className="flex flex-col gap-4">
              
              <div className="grid grid-cols-2 gap-3">
                <Link href="/admin/prestataires/" onClick={() => tap()} className="pressable flex items-center gap-2.5 rounded-[1.4rem] bg-white p-3.5 shadow-card">
                  <Dot icon={Users} size="size-9" tone="bg-leaf-100 text-brand-700" />
                  <span className="text-[0.85rem] font-semibold text-brand-900">Prestataires</span>
                </Link>
                <Link href="/admin/avis/" onClick={() => tap()} className="pressable flex items-center gap-2.5 rounded-[1.4rem] bg-white p-3.5 shadow-card">
                  <Dot icon={BadgeCheck} size="size-9" tone="bg-leaf-100 text-brand-700" />
                  <span className="text-[0.85rem] font-semibold text-brand-900">Avis clients</span>
                </Link>
                <Link href="/admin/statistiques/" onClick={() => tap()} className="pressable flex items-center gap-2.5 rounded-[1.4rem] bg-white p-3.5 shadow-card">
                  <Dot icon={BarChart3} size="size-9" tone="bg-leaf-100 text-brand-700" />
                  <span className="text-[0.85rem] font-semibold text-brand-900">Statistiques</span>
                </Link>
                <Link href="/admin/parametres/" onClick={() => tap()} className="pressable flex items-center gap-2.5 rounded-[1.4rem] bg-white p-3.5 shadow-card">
                  <Dot icon={Settings} size="size-9" tone="bg-leaf-100 text-brand-700" />
                  <span className="text-[0.85rem] font-semibold text-brand-900">Paramètres</span>
                </Link>
                {user?.isSuperAdmin && (
                  <Link href="/admin/utilisateurs/" onClick={() => tap()} className="pressable col-span-2 flex items-center gap-2.5 rounded-[1.4rem] bg-white p-3.5 shadow-card">
                    <Dot icon={UserCog} size="size-9" tone="bg-leaf-100 text-brand-700" />
                    <span className="flex-1 text-[0.85rem] font-semibold text-brand-900">Utilisateurs</span>
                    <ChevronRight className="size-4 text-ink-900/30" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>
          </div>
          </>
        )}
      </Content>
    </>
  );
}
