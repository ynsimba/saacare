import Link from "next/link";
import { Check, ChevronRight, MapPin, Navigation, Sparkles, X } from "lucide-react";
import { Button, Dot } from "./ui";
import { domainOf, ORDER_STATUS, cdf, shortDate } from "@/lib/format";
import { tap } from "@/lib/native";

/** Ancienne décoration de coin : retirée du nouveau design (gardée pour compatibilité). */
export function CornerSwoosh() {
  return null;
}

/** Ligne commune · date, puis personne · montant (affichages compacts). */
export function Meta({ commune, date, person, amount }) {
  return (
    <>
      <p className="mt-1 flex items-center gap-1.5 truncate text-[0.9rem] text-ink-600">
        <MapPin className="size-4 shrink-0 text-ink-600/80" aria-hidden="true" />
        {commune}
        {date ? ` · ${shortDate(date)}` : ""}
      </p>
      <p className="mt-1 truncate text-[0.9rem] font-semibold text-ink-900">
        {person}
        {amount ? <span className="font-bold text-brand-700"> · {cdf(amount)}</span> : null}
      </p>
    </>
  );
}

/**
 * Carte « billet » (maquette) : pastille du service à cheval sur le bord,
 * deux étapes (service, lieu) à gauche, statut / montant / bouton à droite.
 */
export function Ticket({ icon, title, date, place, person, status, amount, cta = "Voir", href, children }) {
  const head = (
    <div className="flex gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Dot icon={Navigation} tone="bg-leaf-500 text-white" anim="icon-fly" />
          <span className="min-w-0">
            <span className="block truncate text-[1.05rem] font-semibold text-brand-900">{title}</span>
            <span className="block truncate text-[0.8rem] text-ink-600">{date ? shortDate(date) : "Date à définir"}</span>
          </span>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <Dot icon={MapPin} tone="bg-brand-700 text-white" />
          <span className="min-w-0">
            <span className="block truncate text-[1.05rem] font-semibold text-brand-900">{place}</span>
            <span className="block truncate text-[0.8rem] text-ink-600">{person}</span>
          </span>
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between gap-2 text-right">
        <p className="text-[0.68rem] text-ink-600">
          Statut : <span className={`font-bold ${status.text || "text-leaf-500"}`}>{status.label}</span>
        </p>
        {amount ? (
          <p className="flex items-baseline gap-1.5">
            <span className="text-[0.68rem] text-ink-600">Montant :</span>
            <span className="text-[1.35rem] font-bold leading-none tracking-tight text-leaf-500">{cdf(amount)}</span>
          </p>
        ) : (
          <span />
        )}
        {cta && (
          <span className="btn-primary inline-flex items-center gap-1 rounded-full py-2 pl-4 pr-2.5 text-[0.75rem] font-semibold uppercase tracking-[0.06em] text-white">
            {cta}
            <ChevronRight className="icon-nudge size-4" strokeWidth={2.6} aria-hidden="true" />
          </span>
        )}
      </div>
    </div>
  );
  return (
    <article className="relative mt-7 rounded-[1.8rem] bg-white px-5 pb-5 pt-8 shadow-card">
      <span className="absolute -top-6 left-6 grid size-12 place-items-center rounded-full bg-brand-700 text-white ring-4 ring-paper" aria-hidden="true">
        {(() => {
          const Icon = icon;
          return <Icon className="size-5" strokeWidth={2.2} />;
        })()}
      </span>
      {href ? (
        <Link href={href} onClick={() => tap()} className="pressable block">
          {head}
        </Link>
      ) : (
        head
      )}
      {children && <div className="mt-4">{children}</div>}
    </article>
  );
}

/** Couleur de texte du statut (le badge devient un libellé coloré). */
export function statusText(status) {
  if (["annulee", "annule", "rejected", "banned"].includes(status)) return "text-coral-800";
  if (["nouvelle", "proposee", "a_verser", "pending"].includes(status)) return "text-flame-500";
  if (["terminee", "suspended"].includes(status)) return "text-ink-600";
  return "text-leaf-500";
}

/** Carte mission prestataire. Avec `actions`, affiche le besoin et Refuser / Accepter. */
export default function MissionCard({ mission, actions, children }) {
  const o = mission.order;
  const d = domainOf(o.domain, o.domain);
  const base = ORDER_STATUS[o.status] || { label: o.status };
  const status = mission.needsResponse ? { label: "Nouvelle offre", text: "text-flame-500" } : { label: base.label, text: statusText(o.status) };
  const busy = actions?.busy === o.id;

  return (
    <Ticket
      icon={d.icon}
      title={o.metier || d.name}
      date={mission.desiredDate || o.desiredDate}
      place={o.commune}
      person={mission.client?.fullName || "Client"}
      status={status}
      amount={mission.amount || o.amount}
      cta={actions ? null : "Voir"}
      href={`/pro/mission/?id=${o.id}`}
    >
      {actions && (
        <div className="flex flex-col gap-3">
          {mission.need && (
            <p className="flex min-w-0 items-start gap-3 rounded-2xl bg-paper px-4 py-3 text-[0.9rem] leading-snug text-ink-900/80">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-brand-700" aria-hidden="true" />
              <span className="line-clamp-2">{mission.need}</span>
            </p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" loading={busy} onClick={() => actions.refuse(o.id)} className="h-12 text-[0.9rem]" icon={X} iconAnim="transition-transform duration-300 group-hover:rotate-90 group-active:rotate-90">
              Refuser
            </Button>
            <Button loading={busy} onClick={() => actions.accept(o.id)} className="h-12 text-[0.85rem]" icon={Check} iconAnim="icon-draw">
              Accepter
            </Button>
          </div>
        </div>
      )}
      {children}
    </Ticket>
  );
}
