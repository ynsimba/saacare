"use client";

import { useState } from "react";
import Link from "next/link";
import { BellRing, CalendarCheck2, Check, ChevronRight, History, MapPin, Sparkles, X } from "lucide-react";
import { Alert, Button, Content, Dot, Hero, Reveal, Segmented, Skeleton } from "@/components/ui";
import { useMissionActions } from "@/lib/missions";
import PendingApproval from "@/components/PendingApproval";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { cdf, domainOf, shortDate } from "@/lib/format";
import { tap } from "@/lib/native";

/* Étapes d'une mission programmée, vues par le prestataire. */
const STEPS = ["Confirmée", "En route", "En cours", "Terminée"];
const stepOf = (m) => (m.order.status === "terminee" ? 3 : m.order.status === "en_cours" ? 2 : m.trip?.status === "en_route" ? 1 : 0);
const when = (m) => m.desiredDate || m.order.desiredDate;
const byDate = (a, b) => new Date(when(a) || a.createdAt || 0) - new Date(when(b) || b.createdAt || 0);
const monthOf = (iso) => (iso ? new Date(iso).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : "Sans date");

/** Offre de SaaCare à accepter ou refuser. */
function OfferCard({ mission, actions, delay }) {
  const o = mission.order;
  const d = domainOf(o.domain, o.domain);
  const busy = actions.busy === o.id;
  return (
    <Reveal as="article" delay={delay} className="rounded-[2rem] bg-white p-5 shadow-card">
      <div className="flex items-start gap-3.5">
        <Dot icon={d.icon} size="size-12" tone="hero-shell text-white" />
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center gap-1.5 text-[0.72rem] font-semibold text-flame-500">
            <span className="live-dot size-1.5 rounded-full bg-flame-500 text-flame-500" aria-hidden="true" />
            Nouvelle offre
          </span>
          <h2 className="truncate text-[1.1rem] font-bold leading-tight text-brand-900">{o.metier || d.name}</h2>
          <p className="mt-0.5 flex items-center gap-1.5 truncate text-[0.85rem] text-ink-600">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            {o.commune}
            {when(mission) ? `, le ${shortDate(when(mission))}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3 rounded-2xl bg-paper px-4 py-3">
        <span className="text-[0.82rem] font-semibold text-ink-600">Vous recevrez</span>
        <span className="text-[1.4rem] font-extrabold leading-none tracking-tight text-brand-900 tabular-nums">
          {mission.amount ? cdf(mission.amount) : "Sur devis"}
        </span>
      </div>

      {mission.need && (
        <p className="mt-3 flex items-start gap-2.5 px-1 text-[0.88rem] leading-snug text-ink-900/80">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden="true" />
          <span className="line-clamp-2">{mission.need}</span>
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button variant="outline" loading={busy} onClick={() => actions.refuse(o.id)} className="h-12 text-[0.92rem]" icon={X} iconAnim="">
          Refuser
        </Button>
        <Button variant="solid" loading={busy} onClick={() => actions.accept(o.id)} className="h-12 text-[0.92rem]" icon={Check} iconAnim="icon-draw">
          Accepter
        </Button>
      </div>
      <Link href={`/pro/mission/?id=${o.id}`} onClick={() => tap()} className="mt-2 block py-1 text-center text-[0.85rem] font-semibold text-brand-700">
        Voir le détail
      </Link>
    </Reveal>
  );
}

/** Mission programmée : où, quand, pour qui, et l'étape atteinte. */
function ScheduledCard({ mission, delay }) {
  const o = mission.order;
  const d = domainOf(o.domain, o.domain);
  const step = stepOf(mission);
  return (
    <Reveal delay={delay} style={{ "--progress": `${(step / 3) * 100}%` }}>
      <Link href={`/pro/mission/?id=${o.id}`} onClick={() => tap()} className="pressable block rounded-[2rem] bg-white p-5 shadow-card">
        <div className="flex items-start gap-3.5">
          <Dot icon={d.icon} size="size-11" tone="hero-shell text-white" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[1.05rem] font-bold leading-tight text-brand-900">{o.metier || d.name}</h2>
            <p className="mt-0.5 truncate text-[0.85rem] text-ink-600">
              {mission.client?.fullName || "Client"}, {o.commune}
            </p>
          </div>
          <ChevronRight className="mt-2.5 size-5 shrink-0 text-ink-900/30" aria-hidden="true" />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 text-[0.85rem]">
          <span className="font-semibold text-brand-800">{when(mission) ? shortDate(when(mission)) : "Date à définir"}</span>
          {mission.amount ? <span className="font-bold text-brand-900 tabular-nums">{cdf(mission.amount)}</span> : null}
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
  for (const m of items) {
    const key = monthOf(when(m) || m.completedAt || m.createdAt);
    const g = groups.at(-1);
    if (g && g.key === key) g.items.push(m);
    else groups.push({ key, items: [m] });
  }
  return groups.map((g, gi) => (
    <Reveal as="section" key={g.key} delay={gi * 80} aria-label={g.key}>
      <h2 className="mb-2 px-1 text-[0.9rem] font-bold capitalize text-brand-900">{g.key}</h2>
      <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
        {g.items.map((m) => {
          const o = m.order;
          const d = domainOf(o.domain, o.domain);
          const cancelled = o.status === "annulee";
          return (
            <li key={o.id}>
              <Link href={`/pro/mission/?id=${o.id}`} onClick={() => tap()} className="pressable flex items-center gap-3 px-4 py-3.5">
                <Dot icon={d.icon} size="size-10" tone={cancelled ? "bg-ink-900/[0.06] text-ink-600" : "bg-leaf-100 text-brand-700"} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.95rem] font-semibold text-brand-900">{o.metier || d.name}</span>
                  <span className="block truncate text-[0.78rem] text-ink-600">
                    {when(m) ? `${shortDate(when(m))}, ` : ""}
                    {o.commune}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={`block text-[0.92rem] font-bold tabular-nums ${cancelled ? "text-ink-600 line-through" : "text-brand-900"}`}>
                    {m.amount ? cdf(m.amount) : "–"}
                  </span>
                  <span className={`block text-[0.72rem] font-semibold ${cancelled ? "text-coral-800" : "text-brand-700"}`}>{cancelled ? "Annulée" : "Terminée"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Reveal>
  ));
}

const EMPTY = {
  offers: { icon: BellRing, title: "Aucune offre à traiter", text: "SaaCare vous propose des missions adaptées à votre profil. Vous serez notifié dès qu’une offre arrive." },
  scheduled: { icon: CalendarCheck2, title: "Aucune mission programmée", text: "Les offres que vous acceptez apparaissent ici, avec leur date et leur avancement." },
  history: { icon: History, title: "Pas encore d’historique", text: "Vos missions terminées ou annulées s’afficheront ici." },
};

function EmptyTab({ tab }) {
  const e = EMPTY[tab];
  const Icon = e.icon;
  return (
    <Reveal className="rounded-[2rem] bg-white px-6 py-9 text-center shadow-card">
      <span className="relative mx-auto grid size-20 place-items-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-leaf-100" />
        <span className="hero-shell relative grid size-11 place-items-center rounded-full text-white">
          <Icon className="size-5" strokeWidth={2.2} />
        </span>
      </span>
      <h2 className="mt-4 text-[1.1rem] font-bold text-brand-900">{e.title}</h2>
      <p className="mx-auto mt-1.5 max-w-xs text-[0.88rem] text-ink-600">{e.text}</p>
    </Reveal>
  );
}

export default function ProMissions() {
  const { user } = useSession();
  const approved = user?.providerStatus === "approved";
  const [picked, setPicked] = useState(null);
  const { data, error, loading, reload } = useLoad(() => (approved ? api.proMissions() : Promise.resolve({ items: [] })), [approved]);
  const actions = useMissionActions(() => reload({ silent: true }));

  const items = data?.items || [];
  const offers = items.filter((m) => m.needsResponse).sort(byDate);
  const scheduled = items.filter((m) => !m.needsResponse && !["terminee", "annulee"].includes(m.order.status)).sort(byDate);
  const history = items.filter((m) => ["terminee", "annulee"].includes(m.order.status)).sort((a, b) => byDate(b, a));
  // Par défaut : les offres s'il y en a, sinon le planning.
  const tab = picked || (offers.length ? "offers" : "scheduled");
  const list = { offers, scheduled, history }[tab];

  return (
    <>
      <Hero title="Mes missions" subtitle="Offres à traiter, planning et historique." user={user} />
      <Content>
        {!approved ? (
          <PendingApproval status={user?.providerStatus} />
        ) : (
          <>
            <Segmented
              value={tab}
              onChange={setPicked}
              items={[
                { value: "offers", label: "Offres", count: offers.length },
                { value: "scheduled", label: "Planning", count: scheduled.length },
                { value: "history", label: "Historique" },
              ]}
            />
            <div key={tab} className="mt-5 flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
              {(actions.error || error) && (
                <div className="lg:col-span-2">
                  <Alert>{actions.error || error}</Alert>
                </div>
              )}
              {loading ? (
                <Skeleton rows={3} />
              ) : !list.length ? (
                <div className="lg:col-span-2">
                  <EmptyTab tab={tab} />
                </div>
              ) : tab === "offers" ? (
                list.map((m, i) => <OfferCard key={m.order.id} mission={m} actions={actions} delay={i * 80} />)
              ) : tab === "scheduled" ? (
                list.map((m, i) => <ScheduledCard key={m.order.id} mission={m} delay={i * 80} />)
              ) : (
                <div className="flex flex-col gap-6 lg:col-span-2">
                  <HistoryList items={list} />
                </div>
              )}
            </div>
          </>
        )}
      </Content>
    </>
  );
}
