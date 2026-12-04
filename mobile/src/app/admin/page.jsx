"use client";

import Link from "next/link";
import { BarChart3, ClipboardList, ShieldCheck, Star, Wallet, Zap } from "lucide-react";
import { Alert, Card, Content, Hero, SectionTitle, Skeleton, StatCard } from "@/components/ui";
import OrderCard from "@/components/OrderCard";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { ORDER_STATUS, cdf, firstName, shortDate } from "@/lib/format";
import { tap } from "@/lib/native";

/** Histogramme des commandes sur 14 jours. */
function OrdersChart({ series = [] }) {
  const days = series.slice(-14);
  const max = Math.max(1, ...days.map((d) => d.orders));
  const total = days.reduce((s, d) => s + d.orders, 0);
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between">
        <p className="text-sm font-semibold uppercase tracking-[0.06em] text-ink-600">Commandes · 14 jours</p>
        <p className="text-2xl font-extrabold">{total}</p>
      </div>
      <div className="mt-5 flex h-32 items-end gap-1.5" role="img" aria-label={`${total} commandes sur 14 jours`}>
        {days.map((d) => (
          <div key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${shortDate(d.day)} : ${d.orders}`}>
            <span
              className={`block rounded-t-lg ${d.orders ? "bg-gradient-to-t from-brand-800 to-leaf-500" : "bg-leaf-100"}`}
              style={{ height: `${Math.max(6, (d.orders / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-ink-600">
        <span>{days[0] ? shortDate(days[0].day) : ""}</span>
        <span>{days.at(-1) ? shortDate(days.at(-1).day) : ""}</span>
      </div>
    </Card>
  );
}

function StatusBreakdown({ counts = {} }) {
  const entries = Object.entries(ORDER_STATUS).map(([k, v]) => [k, v, counts[k] || 0]);
  const total = entries.reduce((s, [, , n]) => s + n, 0) || 1;
  return (
    <Card className="p-5">
      <p className="text-sm font-semibold uppercase tracking-[0.06em] text-ink-600">Commandes par statut</p>
      <ul className="mt-4 flex flex-col gap-3">
        {entries.map(([k, v, n]) => (
          <li key={k} className="flex items-center gap-3 text-sm">
            <span className="w-28 shrink-0 font-semibold">{v.label}</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper">
              <span className="block h-full rounded-full bg-brand-700" style={{ width: `${(n / total) * 100}%` }} />
            </span>
            <span className="w-8 text-right font-bold">{n}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function AdminHome() {
  const { user } = useSession();
  const dash = useLoad(() => api.adminDashboard());
  const k = dash.data?.kpis;
  const toAssign = (dash.data?.recentOrders || []).filter((o) => o.status === "nouvelle");

  return (
    <>
      <Hero title={`Bonjour ${firstName(user?.fullName)}`} subtitle="Administration SaaCare" user={user}>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <StatCard icon={ClipboardList} label="À assigner" value={k ? k.ordersToAssign : "…"} extra={k ? `/ ${k.ordersOpen}` : ""} href="/admin/commandes/" />
          <StatCard icon={Wallet} label="Versements dus" value={k ? cdf(k.payoutsDue) : "…"} href="/admin/versements/" />
          <StatCard icon={ShieldCheck} label="Dossiers à valider" value={k ? k.providersPending : "…"} href="/admin/prestataires/" />
          <StatCard
            icon={Star}
            label="Note moyenne"
            value={k?.averageRating != null ? `${String(k.averageRating).replace(".", ",")} / 5` : "—"}
            extra={k ? `(${k.reviewsCount})` : ""}
            href="/admin/avis/"
          />
        </div>
      </Hero>

      <Content>
        <Alert>{dash.error}</Alert>
        {dash.loading ? (
          <Skeleton rows={3} />
        ) : (
          <div className="grid gap-8 lg:grid-cols-2">
            <section>
              <SectionTitle icon={Zap} iconClass="text-flame-500" title="À assigner" count={k?.ordersToAssign} href="/admin/commandes/" />
              {toAssign.length ? (
                <div className="flex flex-col gap-4">
                  {toAssign.slice(0, 4).map((o) => (
                    <OrderCard key={o.id} order={o} href={`/admin/commande/?id=${o.id}`} person={o.client?.fullName || "Client"} />
                  ))}
                </div>
              ) : (
                <p className="rounded-[1.6rem] bg-white p-5 text-[0.95rem] text-ink-600 shadow-card">Toutes les commandes récentes sont assignées.</p>
              )}

              <div className="mt-6 grid grid-cols-2 gap-3">
                {[
                  { label: "Chiffre encaissé", value: cdf(k?.revenue) },
                  { label: "Commission perçue", value: cdf(k?.commissionEarned) },
                  { label: "Clients", value: k?.clients },
                  { label: "Prestataires", value: k?.providersApproved },
                ].map((s) => (
                  <Card key={s.label} className="p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.06em] text-ink-600">{s.label}</p>
                    <p className="mt-1 truncate text-xl font-extrabold">{s.value ?? "—"}</p>
                  </Card>
                ))}
              </div>
            </section>

            <section>
              <SectionTitle icon={BarChart3} title="Activité" />
              <div className="flex flex-col gap-4">
                <OrdersChart series={dash.data?.series} />
                <StatusBreakdown counts={dash.data?.ordersByStatus} />
                {k?.providersPending > 0 && (
                  <Link
                    href="/admin/prestataires/"
                    onClick={() => tap()}
                    className="pressable flex items-center gap-4 rounded-[1.6rem] bg-flame-100 p-4"
                  >
                    <span className="grid size-12 place-items-center rounded-2xl bg-flame-500 text-white">
                      <ShieldCheck className="size-6" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-extrabold">
                        {k.providersPending} dossier{k.providersPending > 1 ? "s" : ""} à valider
                      </span>
                      <span className="block text-sm text-ink-600">Vérifiez les candidatures des prestataires.</span>
                    </span>
                  </Link>
                )}
              </div>
            </section>
          </div>
        )}
      </Content>
    </>
  );
}
