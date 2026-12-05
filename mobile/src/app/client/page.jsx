"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, ChevronRight, Eye, Plus, Sparkles, Star, Wallet } from "lucide-react";
import { Alert, Content, Dot, Hero, Reveal, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { cdf, domainOf, firstName, initials, shortDate } from "@/lib/format";
import { tap } from "@/lib/native";

/* Étapes du suivi, identiques à l'écran de détail d'une commande. */
const STEPS = ["Envoyée", "Confirmée", "En cours", "Terminée"];
const stepIndex = (status) => (status === "terminee" ? 3 : status === "en_cours" ? 2 : ["confirmee", "programmee"].includes(status) ? 1 : 0);

const STEP_HINT = [
  "Nous préparons une proposition de prestataire.",
  "Votre prestataire est confirmé pour l’intervention.",
  "L’intervention a commencé.",
  "La mission est terminée.",
];

/** Raccourcis vers les services : ouvrent l'annuaire déjà filtré. */
function ServiceShortcuts({ domains }) {
  return (
    <div>
      <p className="mb-3 text-[0.95rem] font-bold text-brand-900">Que vous faut-il ?</p>
      <div className="grid grid-cols-3 gap-2.5">
        {domains.slice(0, 6).map((d) => {
          const meta = domainOf(d.slug, d.name);
          const Icon = meta.icon;
          return (
            <Link
              key={d.slug}
              href={`/client/commander/?domain=${encodeURIComponent(d.slug)}`}
              onClick={() => tap()}
              className="pressable flex flex-col items-center gap-2 rounded-2xl bg-paper px-1 py-3 text-center transition-colors hover:bg-leaf-50"
            >
              <span className="hero-shell grid size-11 place-items-center rounded-full text-white" aria-hidden="true">
                <Icon className="size-5" strokeWidth={2.2} />
              </span>
              <span className="w-full truncate text-[0.78rem] font-semibold text-brand-900">{meta.name || d.name}</span>
            </Link>
          );
        })}
      </div>
      <Link
        href="/client/commander/"
        onClick={() => tap("MEDIUM")}
        className="group btn-primary pressable mt-4 flex h-12 items-center justify-center gap-2 rounded-full text-[0.95rem] font-semibold text-white"
      >
        <Plus className="icon-plus size-5" strokeWidth={2.4} aria-hidden="true" />
        Commander un service
      </Link>
    </div>
  );
}

/** Suivi en direct de la commande la plus récente : l'élément central de l'accueil. */
function Spotlight({ order }) {
  const d = domainOf(order.domain, order.domain);
  const step = stepIndex(order.status);
  const progress = `${(step / (STEPS.length - 1)) * 100}%`;
  const provider = order.provider;

  return (
    <Reveal as="section" aria-label="Suivi de votre commande" className="relative overflow-hidden rounded-[2rem] bg-white p-5 shadow-card" style={{ "--progress": progress }}>
      <div className="flex items-start gap-3.5">
        <Dot icon={d.icon} size="size-12" tone="hero-shell text-white" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[1.15rem] font-bold leading-tight text-brand-900">{order.metier || d.name}</h2>
          <p className="mt-0.5 truncate text-[0.85rem] text-ink-600">
            {order.commune}
            {order.desiredDate ? `, le ${shortDate(order.desiredDate)}` : ""}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-leaf-100 px-2.5 py-1 text-[0.72rem] font-semibold text-brand-700">
          <span className="live-dot size-2 rounded-full bg-leaf-500 text-leaf-500" aria-hidden="true" />
          En direct
        </span>
      </div>

      <div className="mt-6" role="img" aria-label={`Étape ${step + 1} sur 4 : ${STEPS[step]}`}>
        <div className="relative">
          <div className="absolute inset-x-[12.5%] top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-ink-900/[0.07]">
            <div className="rail-fill hero-bg h-full rounded-full" />
          </div>
          <ol className="relative grid grid-cols-4">
            {STEPS.map((label, i) => {
              const done = i < step;
              const current = i === step;
              return (
                <li key={label} className="rail-node flex justify-center">
                  <span
                    className={`grid size-6 place-items-center rounded-full ${
                      done ? "bg-brand-700 text-white" : current ? "bg-leaf-500 text-white ring-[6px] ring-leaf-500/20" : "border-2 border-ink-900/10 bg-white"
                    }`}
                  >
                    {done && <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />}
                    {current && <span className="size-2 rounded-full bg-white" aria-hidden="true" />}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <div className="mt-2.5 grid grid-cols-4 text-center" aria-hidden="true">
          {STEPS.map((label, i) => (
            <span key={label} className={`text-[0.7rem] leading-tight ${i === step ? "font-bold text-brand-800" : i < step ? "font-medium text-ink-600" : "text-ink-900/55"}`}>
              {label}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-paper p-3">
        {provider ? (
          provider.photo ? <img src={provider.photo} alt="" className="size-10 shrink-0 rounded-full object-cover" /> : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-800 text-sm font-bold text-white">{initials(provider.fullName || "")}</span>
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-brand-700">
            <Sparkles className="icon-beat size-5" aria-hidden="true" />
          </span>
        )}
        <p className="min-w-0 text-[0.85rem] leading-snug">
          <span className="block truncate font-semibold text-ink-900">{provider ? provider.fullName : "SaaCare sélectionne votre prestataire"}</span>
          <span className="block text-ink-600">{order.status === "proposee" && provider ? "Demande envoyée : en attente de sa réponse." : STEP_HINT[step]}</span>
        </p>
      </div>

      <Link
        href={`/client/commande/?id=${order.id}`}
        onClick={() => tap()}
        className="group btn-primary pressable mt-4 flex h-13 items-center justify-center gap-2 rounded-full text-[0.95rem] font-semibold text-white"
      >
        Suivre ma commande
        <ArrowRight className="icon-nudge size-5" strokeWidth={2.4} aria-hidden="true" />
      </Link>
    </Reveal>
  );
}

/** Prestataires les mieux notés : accès direct à leur fiche. */
function Recommended({ items }) {
  if (!items.length) return null;
  return (
    <Reveal as="section" aria-label="Prestataires recommandés">
      <div className="mb-3 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[1.1rem] font-bold text-brand-900">Prestataires recommandés</h2>
        <Link href="/client/commander/" onClick={() => tap()} className="text-[0.85rem] font-semibold text-brand-700">
          Tout voir
        </Link>
      </div>
      <div className="scrollbar-none -mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-2 [scrollbar-width:none]">
        {items.map((p) => (
          <Link
            key={p.id}
            href={`/client/prestataire/?id=${p.id}`}
            onClick={() => tap()}
            className="pressable flex w-44 shrink-0 snap-start flex-col rounded-[1.6rem] bg-white p-4 shadow-card"
          >
            {p.photo ? <img src={p.photo} alt="" className="size-12 shrink-0 rounded-full object-cover" /> : <span className="hero-shell grid size-12 place-items-center rounded-full text-[0.9rem] font-bold text-white" aria-hidden="true">
              {initials(p.fullName || p.metier || "S")}
            </span>}
            <span className="mt-3 flex items-center gap-1">
              <span className="truncate font-bold text-brand-900">{p.fullName || "Prestataire"}</span>
              <BadgeCheck className="size-4 shrink-0 text-leaf-500" aria-label="Profil vérifié" />
            </span>
            <span className="truncate text-[0.78rem] text-ink-600">{p.metier}</span>
            <span className="mt-2 inline-flex items-center gap-1 text-[0.8rem] font-semibold text-brand-900">
              {p.reviews > 0 ? (
                <>
                  <Star className="size-3.5 fill-sun-400 text-sun-400" aria-hidden="true" />
                  {Number(p.rating).toFixed(1)}
                  <span className="font-normal text-ink-600">({p.reviews})</span>
                </>
              ) : (
                <span className="rounded-full bg-leaf-100 px-2 py-0.5 text-[0.7rem] text-brand-700">Nouveau</span>
              )}
            </span>
          </Link>
        ))}
      </div>
    </Reveal>
  );
}

/** Autres commandes en cours : lignes compactes. */
function OtherOrders({ orders }) {
  if (!orders.length) return null;
  return (
    <Reveal as="section" aria-label="Autres commandes en cours">
      <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-[1.1rem] font-bold text-brand-900">Vos autres commandes</h2>
        <Link href="/client/commandes/" onClick={() => tap()} className="text-[0.85rem] font-semibold text-brand-700">
          Tout voir
        </Link>
      </div>
      <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
        {orders.slice(0, 3).map((o) => {
          const d = domainOf(o.domain, o.domain);
          return (
            <li key={o.id}>
              <Link href={`/client/commande/?id=${o.id}`} onClick={() => tap()} className="pressable flex items-center gap-3 px-4 py-3.5">
                <Dot icon={d.icon} size="size-10" tone="bg-leaf-100 text-brand-700" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[0.95rem] font-semibold text-brand-900">{o.metier || d.name}</span>
                  <span className="block truncate text-[0.78rem] text-ink-600">
                    {STEPS[stepIndex(o.status)]}
                    {o.desiredDate ? `, ${shortDate(o.desiredDate)}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-[0.85rem] font-bold text-brand-900 tabular-nums">{o.amount ? cdf(o.amount) : "Sur devis"}</span>
                <ChevronRight className="size-4 shrink-0 text-ink-900/30" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
    </Reveal>
  );
}

const PROMISES = [
  { icon: BadgeCheck, title: "Profils vérifiés", text: "Identité, références et entretien avant toute mission." },
  { icon: Eye, title: "Suivi en temps réel", text: "Vous voyez chaque étape, jusqu’à l’arrivée du prestataire." },
  { icon: Wallet, title: "Paiement après validation", text: "Le prestataire n’est payé qu’une fois la mission validée." },
];

export default function ClientHome() {
  const { user } = useSession();
  const active = useLoad(() => api.clientOrders("active"));
  const history = useLoad(() => api.clientOrders("history"));
  const catalog = useLoad(() => api.catalog());
  const providers = useLoad(() => api.providers().catch(() => ({ items: [] })));
  const activeItems = active.data?.items || [];
  const toReview = (history.data?.items || []).filter((o) => o.canReview);
  const [focus, ...others] = activeItems;
  const domains = (catalog.data?.items || []).filter((d) => d.slug !== "academy");
  const top = [...(providers.data?.items || [])].sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0)).slice(0, 8);

  const subtitle = active.loading
    ? " "
    : activeItems.length
      ? `${activeItems.length} commande${activeItems.length > 1 ? "s" : ""} en cours`
      : "Des professionnels vérifiés, chez vous.";

  return (
    <>
      <Hero eyebrow={`Bonjour, ${firstName(user?.fullName)}`} title="SaaCare" subtitle={subtitle} user={user}>
        {catalog.loading ? <Skeleton rows={1} /> : <ServiceShortcuts domains={domains} />}
      </Hero>

      <Content>
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
          <div className="flex min-w-0 flex-col gap-7">
            <Alert>{active.error}</Alert>
            {active.loading ? <Skeleton rows={2} /> : focus ? <Spotlight order={focus} /> : null}

            {toReview.length > 0 && (
              <Reveal delay={60}>
                <Link
                  href={`/client/commande/?id=${toReview[0].id}`}
                  onClick={() => tap()}
                  className="group pressable flex items-center gap-4 rounded-[1.8rem] bg-flame-500 p-4 pr-5 text-white shadow-[0_16px_30px_-16px_rgb(241_90_36/0.8)]"
                >
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/20">
                    <Star className="icon-wiggle size-6 fill-current" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-bold leading-snug">Notez {toReview[0].provider?.fullName || "votre prestataire"}</span>
                    <span className="block truncate text-sm text-white/85">
                      {toReview.length > 1 ? `${toReview.length} missions attendent votre avis` : `Mission ${toReview[0].metier || ""} terminée`}
                    </span>
                  </span>
                  <ArrowRight className="icon-nudge size-5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
                </Link>
              </Reveal>
            )}

            <Recommended items={top} />
            <OtherOrders orders={others} />
          </div>

          {/* Nos engagements : bloc sombre, révélé ligne par ligne. */}
          <Reveal as="aside" delay={80} className="hero-shell relative overflow-hidden rounded-[2rem] p-6 text-white lg:sticky lg:top-8">
            <h2 className="text-[1.25rem] font-bold leading-tight">Ce que SaaCare garantit</h2>
            <ul className="mt-5 flex flex-col gap-5">
              {PROMISES.map(({ icon: Icon, title, text }, i) => (
                <Reveal as="li" key={title} delay={150 + i * 120} className="flex items-start gap-3.5">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/12 ring-1 ring-white/20">
                    <Icon className="size-5 text-leaf-400" strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-semibold">{title}</span>
                    <span className="mt-0.5 block text-[0.85rem] leading-snug text-white/75">{text}</span>
                  </span>
                </Reveal>
              ))}
            </ul>
          </Reveal>
        </div>
      </Content>
    </>
  );
}
