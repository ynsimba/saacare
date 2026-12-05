"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, BadgeCheck, Briefcase, CalendarClock, Check, Clock, Languages, MapPin, Star } from "lucide-react";
import { Alert, Header, Screen, Skeleton, Stars } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { domainOf } from "@/lib/format";
import { tap } from "@/lib/native";

const initialsOf = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "S";
const AVAILABILITY = {
  planning: "Sur rendez-vous",
  immediate: "Disponible rapidement",
  immediat: "Disponible rapidement",
};
const label = (x) => (typeof x === "string" ? x : x?.name || x?.label || x?.title || "");

function OrderCta({ p }) {
  return (
    <Link
      href={`/client/demande/?provider=${p.id}&domain=${encodeURIComponent(p.domain || "")}`}
      onClick={() => tap()}
      className="group btn-primary pressable flex h-14 items-center justify-center gap-2 rounded-full text-[1rem] font-semibold text-white shadow-[0_16px_30px_-14px_rgb(15_107_78/0.75)]"
    >
      Commander ce service
      <ArrowRight className="icon-nudge size-5" strokeWidth={2.4} aria-hidden="true" />
    </Link>
  );
}

function Section({ title, children }) {
  return (
    <section aria-label={title}>
      <h2 className="mb-2 px-1 text-[1.05rem] font-bold text-brand-900">{title}</h2>
      {children}
    </section>
  );
}

function ProviderProfile() {
  const id = useSearchParams().get("id");
  const { data, error, loading } = useLoad(() => api.provider(id), [id]);
  const p = data?.item;

  if (loading) return <Skeleton rows={4} />;
  if (error || !p) return <Alert>{error || "Prestataire introuvable."}</Alert>;

  const meta = domainOf(p.domain, p.domain);
  const reviews = [
    ...(p.verifiedReviews || []).map((r) => ({ id: `v${r.id}`, name: r.firstName, rating: r.rating, body: r.body })),
    ...(p.reviewsList || []).map((r, i) => ({ id: `h${i}`, name: r.name || r.author || "Client", rating: r.rating || 5, body: r.body || r.text || "" })),
  ];
  const facts = [
    { key: "rating", icon: Star, value: p.reviews > 0 ? Number(p.rating).toFixed(1) : "Nouveau", label: p.reviews > 0 ? `${p.reviews} avis` : "Pas encore d’avis" },
    { key: "missions", icon: Briefcase, value: p.missions || 0, label: `mission${(p.missions || 0) > 1 ? "s" : ""} SaaCare` },
    { key: "xp", icon: Clock, value: p.experience || "–", label: p.experience ? `an${p.experience > 1 ? "s" : ""} d’expérience` : "Expérience" },
  ];
  const skills = (p.skills || []).map(label).filter(Boolean);
  const languages = (p.languages || []).map(label).filter(Boolean);
  const zones = (p.zones || []).map(label).filter(Boolean);

  return (
    <div className="flex flex-col gap-6">
      {/* Identité : le premier regard du client. */}
      <section aria-label="Identité" className="hero-shell rounded-[2rem] p-5 text-white">
        <div className="flex items-center gap-4">
          {p.photo ? <img src={p.photo} alt="" className="size-[4.5rem] shrink-0 rounded-full object-cover ring-2 ring-leaf-400/70" /> : <span className="grid size-[4.5rem] shrink-0 place-items-center rounded-full bg-white/15 text-[1.5rem] font-extrabold ring-2 ring-leaf-400/70" aria-hidden="true">
            {initialsOf(p.fullName || p.metier)}
          </span>}
          <div className="min-w-0">
            <h2 className="text-[1.3rem] font-bold leading-tight">{p.fullName || "Prestataire SaaCare"}</h2>
            <p className="mt-0.5 truncate text-[0.88rem] text-white/75">{p.metier || meta.name}</p>
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-leaf-500 px-2.5 py-1 text-[0.75rem] font-semibold">
              <BadgeCheck className="size-3.5" aria-hidden="true" />
              Profil vérifié
            </span>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-white/15 pt-4">
          {facts.map((f) => {
            const FIcon = f.icon;
            return (
              <div key={f.key} className="flex min-w-0 flex-col-reverse rounded-2xl bg-white/[0.07] p-2.5 ring-1 ring-white/10">
                <dt className="mt-0.5 text-[0.68rem] leading-tight text-white/70">{f.label}</dt>
                <dd className="flex items-center gap-1 text-[1.05rem] font-bold tabular-nums">
                  <FIcon className={`size-3.5 ${f.key === "rating" ? "fill-sun-400 text-sun-400" : "text-leaf-400"}`} aria-hidden="true" />
                  {f.value}
                </dd>
              </div>
            );
          })}
        </dl>
      </section>

      {/* Ce que SaaCare a contrôlé : la raison de faire confiance. */}
      <Section title="Vérifié par SaaCare">
        <div className="rounded-[1.6rem] bg-white p-4 shadow-card">
          <ul className="flex flex-col gap-3">
            {["Identité contrôlée", "Références vérifiées", "Entretien et formation SaaCare"].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-leaf-100 text-brand-700" aria-hidden="true">
                  <Check className="size-4" strokeWidth={3} />
                </span>
                <span className="text-[0.9rem] font-medium text-ink-900">{t}</span>
              </li>
            ))}
          </ul>
          {(p.verifiedAt || p.nextCheck || p.seal) && (
            <dl className="mt-4 grid grid-cols-2 gap-2 border-t border-ink-900/[0.06] pt-3 text-[0.78rem]">
              {p.verifiedAt && (
                <div>
                  <dt className="text-ink-600">Vérifié en</dt>
                  <dd className="font-semibold text-brand-900">{p.verifiedAt}</dd>
                </div>
              )}
              {p.nextCheck && (
                <div>
                  <dt className="text-ink-600">Prochain contrôle</dt>
                  <dd className="font-semibold text-brand-900">{p.nextCheck}</dd>
                </div>
              )}
              {p.seal && (
                <div className="col-span-2">
                  <dt className="text-ink-600">Sceau SaaCare</dt>
                  <dd className="font-semibold tracking-wide text-brand-900">{p.seal}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </Section>

      {p.bio && (
        <Section title="À propos">
          <p className="rounded-[1.6rem] bg-white p-4 text-[0.92rem] leading-relaxed text-ink-900/80 shadow-card">{p.bio}</p>
        </Section>
      )}

      <Section title="Infos pratiques">
        <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
          <li className="flex items-center gap-3 px-4 py-3.5">
            <MapPin className="size-5 shrink-0 text-brand-700" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-[0.72rem] text-ink-600">Intervient à</span>
              <span className="block truncate font-semibold text-brand-900">{zones.length ? zones.join(", ") : p.commune || "Kinshasa"}</span>
            </span>
          </li>
          {AVAILABILITY[p.availability] && (
            <li className="flex items-center gap-3 px-4 py-3.5">
              <CalendarClock className="size-5 shrink-0 text-brand-700" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[0.72rem] text-ink-600">Disponibilité</span>
                <span className="block truncate font-semibold text-brand-900">{AVAILABILITY[p.availability]}</span>
              </span>
            </li>
          )}
          {languages.length > 0 && (
            <li className="flex items-center gap-3 px-4 py-3.5">
              <Languages className="size-5 shrink-0 text-brand-700" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[0.72rem] text-ink-600">Langues</span>
                <span className="block truncate font-semibold text-brand-900">{languages.join(", ")}</span>
              </span>
            </li>
          )}
        </ul>
      </Section>

      {skills.length > 0 && (
        <Section title="Compétences">
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <span key={s} className="rounded-full bg-white px-3 py-1.5 text-[0.82rem] font-semibold text-brand-800 ring-1 ring-ink-900/[0.08]">
                {s}
              </span>
            ))}
          </div>
        </Section>
      )}

      <Section title="Avis clients">
        {p.reviews > 0 && (
          <div className="mb-3 flex items-center gap-3 rounded-[1.6rem] bg-white p-4 shadow-card">
            <span className="text-[2rem] font-extrabold leading-none text-brand-900 tabular-nums">{Number(p.rating).toFixed(1)}</span>
            <span>
              <Stars value={Math.round(p.rating)} size="size-4" />
              <span className="mt-0.5 block text-[0.78rem] text-ink-600">
                {p.reviews} avis de clients SaaCare
              </span>
            </span>
          </div>
        )}
        {reviews.length ? (
          <ul className="flex flex-col gap-3">
            {reviews.slice(0, 6).map((r) => (
              <li key={r.id} className="rounded-[1.6rem] bg-white p-4 shadow-card">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-brand-900">{r.name}</span>
                  <Stars value={r.rating} size="size-3.5" />
                </div>
                {r.body && <p className="mt-1.5 text-[0.88rem] leading-snug text-ink-900/75">{r.body}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-[1.6rem] bg-white p-4 text-[0.88rem] text-ink-600 shadow-card">
            Pas encore d’avis : ce prestataire vient de rejoindre SaaCare après vérification de son identité et de ses références.
          </p>
        )}
      </Section>

      {/* Un seul bouton, toujours à portée : collé au-dessus de la barre d'onglets. */}
      <div className="sticky bottom-[calc(var(--safe-bottom)+5.25rem)] z-20 -mx-5 bg-gradient-to-t from-paper via-paper/90 to-transparent px-5 pb-1 pt-5 lg:bottom-6 lg:mx-0 lg:px-0">
        <OrderCta p={p} />
      </div>
    </div>
  );
}

export default function ProviderPage() {
  return (
    <>
      <Header back="/client/commander/" title="Prestataire" narrow />
      <Screen narrow>
        <Suspense fallback={<Skeleton rows={4} />}>
          <ProviderProfile />
        </Suspense>
      </Screen>
    </>
  );
}
