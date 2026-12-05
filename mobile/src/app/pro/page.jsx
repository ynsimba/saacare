"use client";

import Link from "next/link";
import { ArrowRight, Banknote, Bell, BellRing, CalendarDays, Check, CircleCheck, CircleCheckBig, MapPin, Sparkles, Wallet, X } from "lucide-react";
import { Alert, Button, Content, Dot, Hero, KpiTile, Reveal, Skeleton } from "@/components/ui";
import MissionCard from "@/components/MissionCard";
import PendingApproval from "@/components/PendingApproval";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { useMissionActions } from "@/lib/missions";
import { cdf, domainOf, firstName, shortDate } from "@/lib/format";
import { tap } from "@/lib/native";

/* Étapes d'une mission vue par le prestataire. */
const STEPS = ["Confirmée", "En route", "En cours", "Terminée"];
const stepOf = (m) => (m.order.status === "terminee" ? 3 : m.order.status === "en_cours" ? 2 : m.trip?.status === "en_route" ? 1 : 0);
const STEP_HINT = [
  "Préparez votre déplacement : le client vous attend à la date prévue.",
  "Le client suit votre trajet en direct.",
  "Intervention en cours : pensez à la clôturer une fois terminée.",
  "Mission terminée.",
];

/** Nouvelle offre proposée par SaaCare : l'élément central, avec le montant et la décision. */
function OfferSpotlight({ mission, actions, more }) {
  const o = mission.order;
  const d = domainOf(o.domain, o.domain);
  const busy = actions.busy === o.id;
  return (
    <Reveal as="section" aria-label="Nouvelle offre" className="relative overflow-hidden rounded-[2rem] bg-white p-5 shadow-card">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-flame-100 px-2.5 py-1 text-[0.72rem] font-semibold text-flame-500">
          <span className="live-dot size-2 rounded-full bg-flame-500 text-flame-500" aria-hidden="true" />
          Nouvelle offre de SaaCare
        </span>
        {more > 0 && <span className="text-[0.75rem] font-semibold text-ink-600">+{more} autre{more > 1 ? "s" : ""}</span>}
      </div>

      <div className="mt-4 flex items-start gap-3.5">
        <Dot icon={d.icon} size="size-12" tone="hero-shell text-white" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[1.15rem] font-bold leading-tight text-brand-900">{o.metier || d.name}</h2>
          <p className="mt-1 flex items-center gap-1.5 truncate text-[0.85rem] text-ink-600">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            {o.commune}
            {mission.desiredDate ? `, le ${shortDate(mission.desiredDate)}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3 rounded-2xl bg-paper p-4">
        <span className="text-[0.85rem] font-semibold text-ink-600">Vous recevrez</span>
        <span className="text-[1.6rem] font-extrabold leading-none tracking-tight text-brand-900 tabular-nums">
          {mission.amount ? cdf(mission.amount) : "Sur devis"}
        </span>
      </div>

      {mission.need && (
        <p className="mt-3 flex items-start gap-2.5 px-1 text-[0.88rem] leading-snug text-ink-900/80">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden="true" />
          <span className="line-clamp-3">{mission.need}</span>
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button variant="outline" loading={busy} onClick={() => actions.refuse(o.id)} className="h-13 text-[0.95rem]" icon={X} iconAnim="">
          Refuser
        </Button>
        <Button variant="solid" loading={busy} onClick={() => actions.accept(o.id)} className="h-13 text-[0.95rem]" icon={Check} iconAnim="icon-draw">
          Accepter
        </Button>
      </div>
      <Link href={`/pro/mission/?id=${o.id}`} onClick={() => tap()} className="mt-3 block py-1 text-center text-[0.85rem] font-semibold text-brand-700">
        Voir le détail de l’offre
      </Link>
    </Reveal>
  );
}

/** Prochaine mission confirmée : progression et accès direct. */
function NextMission({ mission }) {
  const o = mission.order;
  const d = domainOf(o.domain, o.domain);
  const step = stepOf(mission);
  return (
    <Reveal as="section" aria-label="Prochaine mission" className="relative overflow-hidden rounded-[2rem] bg-white p-5 shadow-card" style={{ "--progress": `${(step / 3) * 100}%` }}>
      <div className="flex items-start gap-3.5">
        <Dot icon={d.icon} size="size-12" tone="hero-shell text-white" />
        <div className="min-w-0 flex-1">
          <p className="text-[0.75rem] font-semibold text-ink-600">Prochaine mission</p>
          <h2 className="truncate text-[1.15rem] font-bold leading-tight text-brand-900">{o.metier || d.name}</h2>
          <p className="mt-0.5 truncate text-[0.85rem] text-ink-600">
            {mission.client?.fullName || "Client"}, {o.commune}
            {mission.desiredDate ? `, le ${shortDate(mission.desiredDate)}` : ""}
          </p>
        </div>
      </div>

      <div className="mt-6" role="img" aria-label={`Étape ${step + 1} sur 4 : ${STEPS[step]}`}>
        <div className="relative">
          <div className="absolute inset-x-[12.5%] top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-ink-900/[0.07]">
            <div className="rail-fill hero-bg h-full rounded-full" />
          </div>
          <ol className="relative grid grid-cols-4">
            {STEPS.map((label, i) => (
              <li key={label} className="rail-node flex justify-center" style={{ transitionDelay: `${400 + i * 120}ms` }}>
                <span
                  className={`grid size-6 place-items-center rounded-full ${
                    i < step ? "bg-brand-700 text-white" : i === step ? "bg-leaf-500 text-white ring-[6px] ring-leaf-500/20" : "border-2 border-ink-900/10 bg-white"
                  }`}
                >
                  {i < step && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
                  {i === step && <span className="size-2 rounded-full bg-white" aria-hidden="true" />}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-2.5 grid grid-cols-4 text-center" aria-hidden="true">
          {STEPS.map((label, i) => (
            <span key={label} className={`text-[0.7rem] leading-tight ${i === step ? "font-bold text-brand-800" : i < step ? "font-medium text-ink-600" : "text-ink-900/60"}`}>
              {label}
            </span>
          ))}
        </div>
      </div>

      <p className="mt-5 rounded-2xl bg-paper p-3 text-[0.85rem] leading-snug text-ink-600">{STEP_HINT[step]}</p>

      <Link
        href={`/pro/mission/?id=${o.id}`}
        onClick={() => tap()}
        className="group btn-primary pressable mt-4 flex h-13 items-center justify-center gap-2 rounded-full text-[0.95rem] font-semibold text-white"
      >
        Ouvrir la mission
        <ArrowRight className="icon-nudge size-5" strokeWidth={2.4} aria-hidden="true" />
      </Link>
    </Reveal>
  );
}

/** Rien à faire pour l'instant : expliquer comment arrivent les missions. */
function EmptyState() {
  return (
    <Reveal as="section" className="relative overflow-hidden rounded-[2rem] bg-white px-6 pb-6 pt-8 text-center shadow-card">
      <span className="relative mx-auto grid size-24 place-items-center" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-leaf-100" />
        <span className="absolute inset-3 rounded-full bg-leaf-200/70" />
        <span className="hero-shell relative grid size-12 place-items-center rounded-full text-white">
          <BellRing className="icon-wiggle size-6" strokeWidth={2.2} />
        </span>
      </span>
      <h2 className="mt-5 text-[1.2rem] font-bold text-brand-900">Aucune mission pour l’instant</h2>
      <p className="mx-auto mt-1.5 max-w-xs text-[0.9rem] text-ink-600">
        SaaCare vous propose des missions adaptées à votre profil. Vous serez notifié dès qu’une mission vous est attribuée.
      </p>
      <Link
        href="/profil/"
        onClick={() => tap()}
        className="group btn-primary pressable mx-auto mt-5 inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 text-[0.95rem] font-semibold text-white"
      >
        Vérifier mes notifications
        <ArrowRight className="icon-nudge size-5" strokeWidth={2.4} aria-hidden="true" />
      </Link>
    </Reveal>
  );
}

/** Bloc sombre : les gains, chiffres réels du serveur. */
function Earnings({ summary }) {
  const rows = [
    { icon: CalendarDays, label: "Versé ce mois-ci", value: cdf(summary.month || 0) },
    { icon: Wallet, label: "À recevoir", value: cdf(summary.pending || 0), hint: summary.pendingCount ? `${summary.pendingCount} versement${summary.pendingCount > 1 ? "s" : ""}` : null },
    { icon: Banknote, label: "Total versé", value: cdf(summary.total || 0) },
    { icon: CircleCheck, label: "Missions terminées", value: summary.completedMissions || 0, count: true },
  ];
  return (
    <Reveal as="aside" delay={80} className="hero-shell relative overflow-hidden rounded-[2rem] p-6 text-white lg:sticky lg:top-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[1.25rem] font-bold leading-tight">Vos gains</h2>
        <span className="grid size-10 place-items-center rounded-full bg-white/12 ring-1 ring-white/20">
          <Wallet className="size-5 text-leaf-400" aria-hidden="true" />
        </span>
      </div>
      <ul className="mt-5 grid grid-cols-2 gap-2.5">
        {rows.map(({ label, ...r }) => (
          <li key={label} className="min-w-0">
            <KpiTile size="sm" tone="glass" label={label} {...r} />
          </li>
        ))}
      </ul>
      <Link
        href="/pro/gains/"
        onClick={() => tap()}
        className="group pressable mt-6 flex h-12 items-center justify-center gap-2 rounded-full bg-white text-[0.92rem] font-semibold text-brand-800"
      >
        Détail des gains
        <ArrowRight className="icon-nudge size-4" strokeWidth={2.4} aria-hidden="true" />
      </Link>
    </Reveal>
  );
}

function ListSection({ icon: Icon, title, items, actions }) {
  if (!items.length) return null;
  return (
    <section aria-label={title}>
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 className="flex items-center gap-2 text-[1.1rem] font-bold text-brand-900">
          <Icon className="size-5 text-brand-700" aria-hidden="true" />
          {title}
        </h2>
        <Link href="/pro/missions/" onClick={() => tap()} className="text-[0.85rem] font-semibold text-brand-700">
          Tout voir
        </Link>
      </div>
      <div className="flex flex-col gap-4">
        {items.map((m) => (
          <MissionCard key={m.order.id} mission={m} actions={actions} />
        ))}
      </div>
    </section>
  );
}

export default function ProHome() {
  const { user } = useSession();
  const approved = user?.providerStatus === "approved";
  const missions = useLoad(() => (approved ? api.proMissions() : Promise.resolve({ items: [] })), [approved]);
  const gains = useLoad(() => api.proGains());
  const actions = useMissionActions(() => Promise.all([missions.reload({ silent: true }), gains.reload({ silent: true })]));

  const items = missions.data?.items || [];
  const offers = items.filter((m) => m.needsResponse);
  const upcoming = items.filter((m) => !m.needsResponse && !["terminee", "annulee"].includes(m.order.status));
  const s = gains.data?.summary;
  const [firstOffer, ...otherOffers] = offers;
  const [next, ...laterMissions] = upcoming;

  return (
    <>
      <Hero eyebrow={`Bonjour, ${firstName(user?.fullName)}`} title={user?.providerProfile?.metier || "Missions"} user={user}>
        <ul className="grid grid-cols-2 gap-2.5 lg:gap-4">
          <li className="min-w-0">
            <KpiTile
              icon={Wallet}
              label="À recevoir"
              value={s ? cdf(s.pending) : "…"}
              hint={s?.pendingCount ? `${s.pendingCount} versement${s.pendingCount > 1 ? "s" : ""}` : "Aucun versement en attente"}
              href="/pro/gains/"
            />
          </li>
          <li className="min-w-0">
            <KpiTile
              icon={CalendarDays}
              label="Missions à venir"
              value={missions.loading ? "…" : upcoming.length}
              count
              hint={upcoming.length ? "Voir le planning" : "Aucune mission prévue"}
              href="/pro/missions/"
            />
          </li>
        </ul>
      </Hero>

      <Content>
        {!approved ? (
          <PendingApproval status={user?.providerStatus} />
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
            <div className="flex min-w-0 flex-col gap-8">
              <Alert>{actions.error || missions.error}</Alert>
              {missions.loading ? (
                <Skeleton rows={2} />
              ) : firstOffer ? (
                <OfferSpotlight mission={firstOffer} actions={actions} more={otherOffers.length} />
              ) : next ? (
                <NextMission mission={next} />
              ) : (
                <EmptyState />
              )}

              {/* Ce qui n'est pas déjà mis en avant au-dessus. */}
              <ListSection icon={Bell} title="Autres offres" items={otherOffers.slice(0, 3)} actions={actions} />
              <ListSection icon={CircleCheckBig} title="Missions à venir" items={(firstOffer ? upcoming : laterMissions).slice(0, 3)} />
            </div>

            {s && <Earnings summary={s} />}
          </div>
        )}
      </Content>
    </>
  );
}
