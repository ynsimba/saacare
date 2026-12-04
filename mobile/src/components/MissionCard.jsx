import Link from "next/link";
import { Check, ChevronRight, MapPin, Sparkles, X } from "lucide-react";
import { Badge, Button, IconTile } from "./ui";
import { domainOf, ORDER_STATUS, cdf, shortDate } from "@/lib/format";

/** Vague verte décorative en bas à droite des cartes. */
export function CornerSwoosh() {
  return (
    <svg className="pointer-events-none absolute -bottom-px -right-px h-14 w-28" viewBox="0 0 112 56" aria-hidden="true">
      <path d="M112 6 C 92 36, 58 52, 18 56 L112 56 Z" fill="#e3f5e9" />
      <path d="M112 22 C 98 40, 76 52, 52 56 L112 56 Z" fill="#c9eed4" />
    </svg>
  );
}

/** Ligne commune · date, puis personne · montant. */
export function Meta({ commune, date, person, amount }) {
  return (
    <>
      <p className="mt-1 flex items-center gap-1.5 truncate text-[0.95rem] text-ink-600">
        <MapPin className="size-4 shrink-0 text-ink-600/80" aria-hidden="true" />
        {commune}
        {date ? ` · ${shortDate(date)}` : ""}
      </p>
      <p className="mt-1 truncate text-[0.95rem] font-semibold text-ink-900">
        {person}
        {amount ? <span className="font-extrabold text-brand-700"> · {cdf(amount)}</span> : null}
      </p>
    </>
  );
}

/**
 * Carte mission prestataire. Avec `actions`, affiche la note de l'offre
 * et les boutons Refuser / Accepter (maquette « Nouvelles offres »).
 */
export default function MissionCard({ mission, actions, children }) {
  const o = mission.order;
  const d = domainOf(o.domain, o.domain);
  const st = mission.needsResponse ? { label: "Nouvelle offre", tone: "bg-flame-500 text-white" } : ORDER_STATUS[o.status] || { label: o.status };
  const busy = actions?.busy === o.id;

  return (
    <article className="relative overflow-hidden rounded-[1.6rem] bg-white p-4 shadow-card lg:p-5">
      <CornerSwoosh />
      <Link href={`/pro/mission/?id=${o.id}`} className="pressable relative flex items-center gap-4">
        <IconTile icon={d.icon} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h3 className="truncate text-[1.15rem] font-extrabold tracking-tight">{o.metier || d.name}</h3>
            <Badge tone={st.tone}>{st.label}</Badge>
          </div>
          <Meta commune={o.commune} date={mission.desiredDate || o.desiredDate} person={mission.client?.fullName || "Client"} amount={mission.amount || o.amount} />
        </div>
        <ChevronRight className="size-5 shrink-0 text-ink-900/35" aria-hidden="true" />
      </Link>

      {actions && (
        <div className="relative mt-4 flex flex-col gap-3 lg:flex-row lg:items-stretch">
          {mission.need && (
            <p className="flex min-w-0 items-start gap-3 rounded-2xl bg-[#F4F5F3] px-4 py-3.5 text-[0.95rem] leading-snug text-ink-900/80 lg:flex-1 lg:items-center">
              <Sparkles className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden="true" />
              <span className="line-clamp-2">{mission.need}</span>
            </p>
          )}
          <div className="grid grid-cols-2 gap-3 lg:w-80 lg:shrink-0">
            <Button variant="outline" loading={busy} onClick={() => actions.refuse(o.id)}>
              <X className="size-5" aria-hidden="true" /> Refuser
            </Button>
            <Button loading={busy} onClick={() => actions.accept(o.id)}>
              <Check className="size-5" aria-hidden="true" /> Accepter
            </Button>
          </div>
        </div>
      )}
      {children && <div className="relative mt-4">{children}</div>}
    </article>
  );
}
