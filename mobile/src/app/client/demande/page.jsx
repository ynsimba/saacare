"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BadgeCheck, CalendarCheck, CalendarDays, CalendarRange, CheckCircle2, Home, MapPin, Plus, Repeat, ShieldCheck, Star } from "lucide-react";
import { Alert, Button, Header, PickerField, Screen, Skeleton, SoftField } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { useSession } from "@/lib/session";
import { COMMUNES, domainOf, longDate } from "@/lib/format";
import { success, tap } from "@/lib/native";

const FREQUENCIES = [
  { value: "ponctuelle", label: "Une fois", icon: CalendarCheck },
  { value: "hebdomadaire", label: "Chaque semaine", icon: Repeat },
  { value: "mensuelle", label: "Chaque mois", icon: CalendarRange },
];

/* Idées de précisions par service : un toucher les ajoute à la description. */
const IDEAS = {
  "kids-care": ["2 enfants", "Repas inclus", "Aide aux devoirs", "Soirée"],
  wale: ["Après accouchement", "Soins du bébé", "Repas de la maman", "Nuit"],
  home: ["Ménage complet", "Repassage", "Cuisine", "Grand nettoyage"],
  driver: ["Ma voiture", "Toute la journée", "Aéroport", "Rendez-vous"],
  tutora: ["Primaire", "Secondaire", "Maths", "Français"],
  assist: ["Personne âgée", "Compagnie", "Aide aux repas", "Rendez-vous médical"],
};
const DEFAULT_IDEAS = ["Matin", "Après-midi", "Urgent", "Matériel fourni"];

const initialsOf = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "S";

function today(offset = 0) {
  return new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
}

function StepTitle({ n, children, hint }) {
  return (
    <div className="px-1">
      <h2 className="flex items-center gap-2.5 text-[1.05rem] font-bold text-brand-900">
        <span className="hero-shell grid size-7 place-items-center rounded-full text-[0.8rem] font-bold text-white" aria-hidden="true">
          {n}
        </span>
        {children}
      </h2>
      {hint && <p className="mt-0.5 pl-[2.4rem] text-[0.8rem] text-ink-600">{hint}</p>}
    </div>
  );
}

/** En tête : pour qui est la demande (prestataire choisi, ou SaaCare choisit). */
function ForWhom({ provider, service }) {
  return (
    <section aria-label="Pour qui" className="hero-shell rounded-[2rem] p-4 text-white">
      <div className="flex items-center gap-3.5">
        {provider ? (
          provider.photo ? <img src={provider.photo} alt="" className="size-12 shrink-0 rounded-full object-cover ring-2 ring-leaf-400/70" /> : <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15 text-[0.95rem] font-bold ring-2 ring-leaf-400/70" aria-hidden="true">
            {initialsOf(provider.fullName || provider.metier)}
          </span>
        ) : (
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15 ring-1 ring-white/20" aria-hidden="true">
            <service.icon className="size-5" strokeWidth={2.2} />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[0.75rem] text-white/70">{provider ? "Votre prestataire" : "Votre service"}</p>
          <p className="flex items-center gap-1.5">
            <span className="truncate font-bold">{provider ? provider.fullName : service.name}</span>
            {provider && <BadgeCheck className="size-4 shrink-0 text-leaf-400" aria-label="Profil vérifié" />}
          </p>
          <p className="truncate text-[0.8rem] text-white/75">
            {provider ? (
              <>
                {provider.metier}
                {provider.reviews > 0 && (
                  <span className="ml-1.5 inline-flex items-center gap-0.5">
                    <Star className="size-3 fill-sun-400 text-sun-400" aria-hidden="true" />
                    {Number(provider.rating).toFixed(1)}
                  </span>
                )}
              </>
            ) : (
              "SaaCare choisit un profil vérifié pour vous"
            )}
          </p>
        </div>
        <Link href="/client/commander/" onClick={() => tap()} className="shrink-0 rounded-full bg-white/12 px-3 py-1.5 text-[0.8rem] font-semibold ring-1 ring-white/20">
          Changer
        </Link>
      </div>
      <p className="mt-3 flex items-start gap-2 border-t border-white/15 pt-3 text-[0.78rem] leading-snug text-white/75">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-leaf-400" aria-hidden="true" />
        {provider
          ? "Votre demande est transmise à l’équipe SaaCare, qui la lui confie après vérification de sa disponibilité. S’il n’est pas disponible, nous vous proposons un autre profil vérifié."
          : "SaaCare étudie votre demande et vous propose un profil vérifié avant l’intervention."}
      </p>
    </section>
  );
}

function OrderRequest() {
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useSession();
  const domain = params.get("domain") || "";
  const providerId = params.get("provider") || "";
  const catalog = useLoad(() => api.catalog());
  const prov = useLoad(() => (providerId ? api.provider(providerId) : Promise.resolve(null)), [providerId]);
  const provider = prov.data?.item || null;
  const slug = provider?.domain || domain;

  const [form, setForm] = useState({ need: "", commune: user?.commune || "Gombe", address: user?.address || "", desiredDate: today(1), frequency: "ponctuelle" });
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const domainName = (catalog.data?.items || []).find((d) => d.slug === slug)?.name;
  const service = domainOf(slug, domainName);
  const needOk = form.need.trim().length >= 5;
  const ideas = IDEAS[slug] || DEFAULT_IDEAS;

  const addIdea = (idea) => {
    tap();
    setForm((f) => {
      const cur = f.need.trim();
      if (cur.toLowerCase().includes(idea.toLowerCase())) return f;
      return { ...f, need: cur ? `${cur}, ${idea.toLowerCase()}` : idea };
    });
  };

  const submit = async () => {
    setSending(true);
    setError("");
    try {
      const res = await api.createOrder({
        domain: slug,
        metier: provider?.metier || "",
        // Prestataire choisi : le serveur lui propose directement la course (statut « proposée »).
        providerProfileId: provider ? Number(provider.id) : undefined,
        need: form.need.trim(),
        commune: form.commune,
        address: form.address.trim() || undefined,
        desiredDate: form.desiredDate || undefined,
        frequency: form.frequency,
      });
      success();
      router.replace(`/client/commande/?id=${res.item.id}&new=1`);
    } catch (err) {
      setError(err.message);
      setSending(false);
    }
  };

  if (catalog.loading || prov.loading) return <Skeleton rows={4} />;
  if (!slug) {
    return (
      <div className="rounded-[2rem] bg-white p-6 text-center shadow-card">
        <p className="font-bold text-brand-900">Choisissez d’abord un service</p>
        <Link href="/client/commander/" className="mt-3 inline-block text-[0.9rem] font-semibold text-brand-700">
          Voir les prestataires
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-7">
      <Alert>{prov.error}</Alert>
      <ForWhom provider={provider} service={service} />

      {/* 1. Quoi */}
      <section aria-label="Votre besoin" className="flex flex-col gap-3">
        <StepTitle n={1} hint="Qui, quoi, combien de temps : quelques mots suffisent.">
          Votre besoin
        </StepTitle>
        <textarea
          required
          rows={4}
          aria-label="Décrivez ce qu’il faut faire"
          placeholder="Ex. : garde de deux enfants (3 et 6 ans) de 8 h à 17 h, repas inclus."
          value={form.need}
          onChange={set("need")}
          className="block w-full resize-none rounded-2xl border border-ink-900/[0.08] bg-white p-4 text-[0.98rem] leading-relaxed text-ink-900 shadow-[0_1px_2px_rgb(19_32_27/0.05)] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-ink-900/35 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/12"
        />
        <div className="flex flex-wrap gap-2" aria-label="Ajouter une précision">
          {ideas.map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => addIdea(idea)}
              className="pressable inline-flex h-8 items-center gap-1 rounded-full bg-white px-3 text-[0.78rem] font-semibold text-brand-700 ring-1 ring-ink-900/[0.08]"
            >
              <Plus className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
              {idea}
            </button>
          ))}
        </div>
      </section>

      {/* 2. Où */}
      <section aria-label="Lieu" className="flex flex-col gap-3">
        <StepTitle n={2} hint="Là où le prestataire doit venir.">
          Où ?
        </StepTitle>
        <PickerField label="Commune" title="Votre commune" searchPlaceholder="Rechercher une commune" icon={MapPin} value={form.commune} onChange={set("commune")} options={COMMUNES.map((c) => ({ value: c, label: c }))} />
        <SoftField label="Adresse (avenue, n°, repère)" icon={Home} autoComplete="street-address" value={form.address} onChange={set("address")} />
      </section>

      {/* 3. Quand */}
      <section aria-label="Date" className="flex flex-col gap-3">
        <StepTitle n={3}>Quand ?</StepTitle>
        <SoftField label="Date souhaitée" icon={CalendarDays} type="date" min={today()} value={form.desiredDate} onChange={set("desiredDate")} />
        <div role="radiogroup" aria-label="Fréquence" className="grid grid-cols-3 gap-2">
          {FREQUENCIES.map((f) => {
            const on = form.frequency === f.value;
            const FIcon = f.icon;
            return (
              <button
                key={f.value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  tap();
                  setForm((x) => ({ ...x, frequency: f.value }));
                }}
                className={`pressable flex flex-col items-center gap-1 rounded-2xl px-2 py-3 text-center transition-colors ${
                  on ? "bg-brand-800 text-white shadow-[0_10px_22px_-12px_rgb(10_77_59/0.8)]" : "bg-white text-ink-900 ring-1 ring-ink-900/[0.08]"
                }`}
              >
                <FIcon className={`size-5 ${on ? "text-leaf-200" : "text-brand-700"}`} aria-hidden="true" />
                <span className="text-[0.8rem] font-semibold leading-tight">{f.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Récapitulatif */}
      <section aria-label="Récapitulatif" className="rounded-[1.8rem] bg-white p-5 shadow-card">
        <h2 className="font-bold text-brand-900">Récapitulatif</h2>
        <dl className="mt-3 flex flex-col gap-2.5 text-[0.88rem]">
          {[
            ["Service", provider?.metier || service.name],
            ["Prestataire", provider ? provider.fullName : "Choisi par SaaCare"],
            ["Lieu", [form.address.trim(), form.commune].filter(Boolean).join(", ")],
            ["Date", form.desiredDate ? longDate(form.desiredDate) : "À définir"],
            ["Fréquence", FREQUENCIES.find((f) => f.value === form.frequency)?.label],
          ].map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4">
              <dt className="shrink-0 text-ink-600">{k}</dt>
              <dd className="min-w-0 truncate text-right font-semibold text-brand-900 first-letter:uppercase">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex items-end justify-between gap-3 border-t border-ink-900/[0.07] pt-4">
          <span className="text-[0.85rem] text-ink-600">Estimation</span>
          <span className="text-[1.4rem] font-extrabold leading-none tracking-tight text-brand-900">Sur devis</span>
        </div>
        <p className="mt-3 text-[0.75rem] text-ink-600">Aucun paiement maintenant : le montant est confirmé avec vous avant l’intervention.</p>
      </section>

      <Alert>{error}</Alert>

      {/* Bouton toujours à portée, au-dessus de la barre d'onglets. */}
      <div className="sticky bottom-[calc(var(--safe-bottom)+5.25rem)] z-20 -mx-5 -mt-3 bg-gradient-to-t from-paper via-paper/90 to-transparent px-5 pb-1 pt-5 lg:bottom-6 lg:mx-0 lg:px-0">
        <Button variant="solid" onClick={submit} loading={sending} disabled={!needOk} icon={CheckCircle2} iconAnim="icon-draw">
          {needOk ? "Confirmer la commande" : "Décrivez votre besoin"}
        </Button>
      </div>
    </div>
  );
}

export default function OrderRequestPage() {
  return (
    <>
      <Header back="/client/commander/" title="Votre demande" subtitle="Trois questions, et SaaCare s’occupe du reste." narrow />
      <Screen narrow>
        <Suspense fallback={<Skeleton rows={4} />}>
          <OrderRequest />
        </Suspense>
      </Screen>
    </>
  );
}
