"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, BadgeCheck, ChevronRight, LayoutGrid, ShieldCheck, Star } from "lucide-react";
import { Alert, Dot, Header, Screen, Skeleton, SoftField } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { domainOf } from "@/lib/format";
import { tap } from "@/lib/native";

const RATINGS = [
  { value: 0, label: "Toutes les notes" },
  { value: 4.5, label: "4,5 et plus" },
  { value: 4, label: "4 et plus" },
  { value: 3, label: "3 et plus" },
];
const initialsOf = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "S";

/** Annuaire des prestataires validés, filtrable par service et par note. */
function ProviderDirectory({ domains, service, onService, onPick }) {
  const list = useLoad(() => api.providers());
  const [minRating, setMinRating] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const items = (list.data?.items || [])
    .filter((p) => (!service || p.domain === service) && (!minRating || (p.rating || 0) >= minRating))
    .sort((a, b) => (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0));
  const shown = showAll ? items : items.slice(0, 5);

  return (
    <section aria-label="Nos prestataires">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-[1.1rem] font-bold text-brand-900">Nos prestataires</h2>
        {!list.loading && <span className="text-[0.8rem] text-ink-600">{items.length} profil{items.length > 1 ? "s" : ""}</span>}
      </div>

      {/* Filtres en listes déroulantes. */}
      <div className="grid grid-cols-2 gap-3">
        <SoftField
          label="Service"
          icon={LayoutGrid}
          as="select"
          value={service}
          onChange={(e) => {
            tap();
            onService(e.target.value);
          }}
          options={[{ value: "", label: "Tous" }, ...domains.map((d) => ({ value: d.slug, label: domainOf(d.slug, d.name).name || d.name }))]}
        />
        <SoftField
          label="Avis"
          icon={Star}
          as="select"
          value={String(minRating)}
          onChange={(e) => {
            tap();
            setMinRating(Number(e.target.value));
          }}
          options={RATINGS.map((r) => ({ value: String(r.value), label: r.value ? `${r.label.replace(" et plus", "")} ★ et +` : "Toutes" }))}
        />
      </div>

      <div className="mt-3">
        {list.loading ? (
          <Skeleton rows={2} />
        ) : list.error ? (
          <Alert>{list.error}</Alert>
        ) : items.length ? (
          <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
            {shown.map((p) => {
              const meta = domainOf(p.domain, p.domain);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      tap();
                      onPick(p);
                    }}
                    className="pressable flex w-full items-center gap-3 px-4 py-3.5 text-left"
                    aria-label={`${p.fullName || "Prestataire"}, ${p.metier || meta.name} : voir la fiche`}
                  >
                    {p.photo ? <img src={p.photo} alt="" className="size-11 shrink-0 rounded-full object-cover" /> : <span className="hero-shell grid size-11 shrink-0 place-items-center rounded-full text-[0.85rem] font-bold text-white" aria-hidden="true">
                      {initialsOf(p.fullName || p.metier)}
                    </span>}
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate text-[0.95rem] font-semibold text-brand-900">{p.fullName || "Prestataire SaaCare"}</span>
                        <BadgeCheck className="size-4 shrink-0 text-leaf-500" aria-label="Profil vérifié" />
                      </span>
                      <span className="block truncate text-[0.78rem] text-ink-600">
                        {p.metier || meta.name}
                        {p.commune ? `, ${p.commune}` : ""}
                        {p.experience ? `, ${p.experience} an${p.experience > 1 ? "s" : ""} d’expérience` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      {p.reviews > 0 ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-[0.9rem] font-bold text-brand-900">
                            <Star className="size-3.5 fill-sun-400 text-sun-400" aria-hidden="true" />
                            {Number(p.rating).toFixed(1)}
                          </span>
                          <span className="block text-[0.7rem] text-ink-600">{p.reviews} avis</span>
                        </>
                      ) : (
                        <span className="rounded-full bg-leaf-100 px-2 py-0.5 text-[0.7rem] font-semibold text-brand-700">Nouveau</span>
                      )}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-ink-900/30" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
            {items.length > 5 && (
              <li>
                <button
                  type="button"
                  onClick={() => {
                    tap();
                    setShowAll((v) => !v);
                  }}
                  className="pressable w-full px-4 py-3 text-center text-[0.85rem] font-semibold text-brand-700"
                >
                  {showAll ? "Afficher moins" : `Voir les ${items.length} prestataires`}
                </button>
              </li>
            )}
          </ul>
        ) : (
          <p className="rounded-[1.6rem] bg-white p-4 text-center text-[0.88rem] text-ink-600 shadow-card">
            Aucun prestataire ne correspond à ces filtres.
          </p>
        )}
      </div>
    </section>
  );
}


/** Choisir un prestataire (fiche, puis demande) ou laisser SaaCare choisir. */
function Directory() {
  const params = useSearchParams();
  const router = useRouter();
  const catalog = useLoad(() => api.catalog());
  const [service, setService] = useState(params.get("domain") || "");
  const domains = (catalog.data?.items || []).filter((d) => d.slug !== "academy");
  const chosen = service ? domainOf(service, domains.find((d) => d.slug === service)?.name) : null;

  if (catalog.loading) return <Skeleton rows={4} />;

  return (
    <div className="flex flex-col gap-6">
      <Alert>{catalog.error}</Alert>
      <ProviderDirectory domains={domains} service={service} onService={setService} onPick={(p) => router.push(`/client/prestataire/?id=${p.id}`)} />

      <section aria-label="Laisser SaaCare choisir" className="rounded-[1.8rem] bg-white p-5 shadow-card">
        <div className="flex items-start gap-3.5">
          <Dot icon={ShieldCheck} size="size-11" tone="bg-leaf-100 text-brand-700" />
          <p className="min-w-0 text-[0.92rem] leading-snug">
            <span className="block font-bold text-brand-900">Pas de préférence ?</span>
            <span className="mt-1 block text-[0.84rem] text-ink-600">
              {chosen ? `SaaCare choisit pour vous un profil ${chosen.name} vérifié et disponible.` : "Choisissez un service ci-dessus : SaaCare vous propose un profil vérifié et disponible."}
            </span>
          </p>
        </div>
        {chosen && (
          <Link
            href={`/client/demande/?domain=${encodeURIComponent(service)}`}
            onClick={() => tap()}
            className="group pressable mt-4 flex h-12 items-center justify-center gap-2 rounded-full border-2 border-brand-700/20 text-[0.92rem] font-semibold text-brand-700"
          >
            Laisser SaaCare choisir
            <ArrowRight className="icon-nudge size-4" strokeWidth={2.4} aria-hidden="true" />
          </Link>
        )}
      </section>
    </div>
  );
}

export default function Commander() {
  return (
    <>
      <Header back="/client/" title="Commander" subtitle="Choisissez un professionnel vérifié, ou laissez SaaCare choisir." narrow />
      <Screen narrow>
        <Suspense fallback={<Skeleton rows={4} />}>
          <Directory />
        </Suspense>
      </Screen>
    </>
  );
}
