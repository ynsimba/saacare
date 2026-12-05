"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronRight, ClipboardList, History, Star } from "lucide-react";
import { Alert, Content, Dot, Hero, Reveal, Segmented, Skeleton } from "@/components/ui";
import { useSession } from "@/lib/session";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { cdf, domainOf, shortDate } from "@/lib/format";
import { tap } from "@/lib/native";

/* Étapes d'une commande vues par le client. */
const STEPS = ["Envoyée", "Confirmée", "En cours", "Terminée"];
const stepOf = (o) => (o.status === "terminee" ? 3 : o.status === "en_cours" ? 2 : ["confirmee", "programmee"].includes(o.status) ? 1 : 0);
const monthOf = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "Sans date");
const dateOf = (o) => o.desiredDate || o.createdAt;

/** Commande en cours : service, prestataire, date et avancement. */
function ActiveCard({ order, delay }) {
  const d = domainOf(order.domain, order.domain);
  const step = stepOf(order);
  return (
    <Reveal delay={delay} style={{ "--progress": `${(step / 3) * 100}%` }}>
      <Link href={`/client/commande/?id=${order.id}`} onClick={() => tap()} className="pressable block rounded-[2rem] bg-white p-5 shadow-card">
        <div className="flex items-start gap-3.5">
          <Dot icon={d.icon} size="size-11" tone="hero-shell text-white" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[1.05rem] font-bold leading-tight text-brand-900">{order.metier || d.name}</h2>
            <p className="mt-0.5 truncate text-[0.85rem] text-ink-600">{order.provider?.fullName || "SaaCare sélectionne votre prestataire"}</p>
          </div>
          <ChevronRight className="mt-2.5 size-5 shrink-0 text-ink-900/30" aria-hidden="true" />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-[0.85rem]">
          <span className="min-w-0 truncate font-semibold text-brand-800">
            {dateOf(order) ? shortDate(dateOf(order)) : "Date à définir"}
            {order.commune ? `, ${order.commune}` : ""}
          </span>
          <span className="shrink-0 font-bold text-brand-900 tabular-nums">{order.amount ? cdf(order.amount) : "Sur devis"}</span>
        </div>

        <div className="mt-3" role="img" aria-label={`Étape ${step + 1} sur 4 : ${STEPS[step]}`}>
          <div className="h-1.5 overflow-hidden rounded-full bg-ink-900/[0.07]">
            <div className="rail-fill hero-bg h-full rounded-full" style={{ minWidth: "0.75rem" }} />
          </div>
          <p className="mt-2 text-[0.75rem] text-ink-600">
            <span className="font-bold text-brand-800">{STEPS[step]}</span>
            {step < 3 ? `, puis ${STEPS[step + 1].toLowerCase()}` : ""}
          </p>
        </div>
      </Link>
    </Reveal>
  );
}

/** Historique : lignes compactes groupées par mois. */
function HistoryList({ items }) {
  const groups = [];
  for (const o of items) {
    const key = monthOf(dateOf(o));
    const g = groups.at(-1);
    if (g && g.key === key) g.items.push(o);
    else groups.push({ key, items: [o] });
  }
  return groups.map((g, gi) => (
    <Reveal as="section" key={g.key} delay={gi * 80} aria-label={g.key}>
      <h2 className="mb-2 px-1 text-[0.9rem] font-bold capitalize text-brand-900">{g.key}</h2>
      <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
        {g.items.map((o) => {
          const d = domainOf(o.domain, o.domain);
          const cancelled = o.status === "annulee";
          return (
            <li key={o.id}>
              <Link href={`/client/commande/?id=${o.id}`} onClick={() => tap()} className="pressable flex items-center gap-3 px-4 py-3.5">
                <Dot icon={d.icon} size="size-10" tone={cancelled ? "bg-ink-900/[0.06] text-ink-600" : "bg-leaf-100 text-brand-700"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.95rem] font-semibold text-brand-900">{o.metier || d.name}</span>
                  <span className="block truncate text-[0.78rem] text-ink-600">
                    {dateOf(o) ? `${shortDate(dateOf(o))}, ` : ""}
                    {o.provider?.fullName || o.commune}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  {o.canReview ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-flame-100 px-2.5 py-1 text-[0.72rem] font-semibold text-flame-500">
                      <Star className="size-3.5 fill-flame-500" aria-hidden="true" />
                      À noter
                    </span>
                  ) : (
                    <>
                      <span className={`block text-[0.92rem] font-bold tabular-nums ${cancelled ? "text-ink-600 line-through" : "text-brand-900"}`}>
                        {o.amount ? cdf(o.amount) : "–"}
                      </span>
                      <span className={`block text-[0.72rem] font-semibold ${cancelled ? "text-coral-800" : "text-brand-700"}`}>{cancelled ? "Annulée" : "Terminée"}</span>
                    </>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Reveal>
  ));
}

function EmptyTab({ active }) {
  const Icon = active ? ClipboardList : History;
  return (
    <Reveal className="rounded-[2rem] bg-white px-6 py-9 text-center shadow-card">
      <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-leaf-100" />
        <span className="hero-shell relative grid size-11 place-items-center rounded-full text-white">
          <Icon className="size-5" strokeWidth={2.2} />
        </span>
      </span>
      <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">{active ? "Rien en cours" : "Pas encore d’historique"}</h2>
      <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">
        {active ? "Vos commandes en cours et leur avancement apparaîtront ici." : "Vos commandes terminées ou annulées s’afficheront ici."}
      </p>
      <Link
        href="/client/commander/"
        onClick={() => tap()}
        className="group btn-primary pressable mx-auto mt-5 inline-flex h-12 items-center justify-center gap-2 rounded-full px-6 text-[0.92rem] font-semibold text-white"
      >
        Commander un service
        <ArrowRight className="icon-nudge size-4" strokeWidth={2.4} aria-hidden="true" />
      </Link>
    </Reveal>
  );
}

export default function Orders() {
  const { user } = useSession();
  const [tab, setTab] = useState("active");
  const active = useLoad(() => api.clientOrders("active"));
  const history = useLoad(() => api.clientOrders("history"));
  const current = tab === "active" ? active : history;
  const items = current.data?.items || [];
  const toReview = (history.data?.items || []).filter((o) => o.canReview).length;

  return (
    <>
      <Hero title="Mes commandes" subtitle="Suivez vos services en cours et votre historique." user={user} />
      <Content>
        <div className="flex flex-col gap-5">
          <Segmented
            value={tab}
            onChange={setTab}
            items={[
              { value: "active", label: "En cours", count: active.data?.items?.length },
              { value: "history", label: "Historique", count: toReview },
            ]}
          />
          <Alert>{current.error}</Alert>
          <div key={tab} className={`flex flex-col gap-4 ${tab === "active" && items.length ? "lg:grid lg:grid-cols-2 lg:items-start 2xl:grid-cols-3" : ""}`}>
            {current.loading ? (
              <Skeleton rows={3} />
            ) : !items.length ? (
              <EmptyTab active={tab === "active"} />
            ) : tab === "active" ? (
              items.map((o, i) => <ActiveCard key={o.id} order={o} delay={i * 80} />)
            ) : (
              <div className="flex flex-col gap-6">
                <HistoryList items={items} />
              </div>
            )}
          </div>
        </div>
      </Content>
    </>
  );
}
