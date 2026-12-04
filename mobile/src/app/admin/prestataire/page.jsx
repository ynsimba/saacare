"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Download, ExternalLink, FileText, X } from "lucide-react";
import { Alert, Badge, Button, Card, Header, IconTile, Screen, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { domainOf, PROVIDER_STATUS } from "@/lib/format";
import { success } from "@/lib/native";

const DOCUMENTS = [
  ["photo", "Photo d’identité"],
  ["identity", "Pièce d’identité"],
  ["cv", "CV"],
  ["motivationLetter", "Lettre de motivation"],
];

const LABELS = {
  gender: { F: "Femme", M: "Homme" },
  maritalStatus: {
    celibataire: "Célibataire",
    marie: "Marié(e)",
    divorce: "Divorcé(e)",
    veuf: "Veuf / Veuve",
    "union-libre": "Union libre",
  },
  religion: {
    chretien: "Chrétien(ne)",
    musulman: "Musulman(e)",
    kimbanguiste: "Kimbanguiste",
    autre: "Autre",
    aucune: "Aucune / préfère ne pas dire",
  },
  idType: {
    "carte-electeur": "Carte d’électeur",
    passeport: "Passeport",
    permis: "Permis de conduire",
  },
  emergencyRelation: {
    conjoint: "Conjoint(e)",
    parent: "Parent",
    "frere-soeur": "Frère / Sœur",
    enfant: "Enfant",
    ami: "Ami(e)",
    autre: "Autre",
  },
  availability: {
    "plein-temps": "Plein temps",
    "temps-partiel": "Temps partiel",
    missions: "Missions ponctuelles",
    nuit: "Nuit",
    week: "En semaine",
  },
  payoutMethod: { mobile_money: "Mobile Money", bank: "Virement", cash: "Espèces" },
  experience: { "moins-2": "Moins de 2 ans", "2-5": "2 à 5 ans", "plus-5": "Plus de 5 ans" },
};

const SAFE_DOC = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/;

function named(group, value) {
  if (value == null || value === "") return "—";
  return LABELS[group]?.[value] || String(value);
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(String(iso).length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function experienceLabel(value) {
  if (value == null || value === "") return "—";
  if (LABELS.experience[value]) return LABELS.experience[value];
  if (typeof value === "number" || /^\d+$/.test(String(value))) {
    const n = Number(value);
    return `${n} an${n > 1 ? "s" : ""}`;
  }
  return String(value);
}

function useSafeDocument(dataUrl) {
  const [parsed, setParsed] = useState(null);

  useEffect(() => {
    const match = SAFE_DOC.exec(dataUrl || "");
    if (!match) {
      setParsed(null);
      return undefined;
    }
    let url = "";
    try {
      const binary = atob(match[2].replace(/\s/g, ""));
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      url = URL.createObjectURL(new Blob([bytes], { type: match[1] }));
      setParsed({ mime: match[1], url });
    } catch {
      setParsed(null);
      return undefined;
    }
    return () => URL.revokeObjectURL(url);
  }, [dataUrl]);

  return parsed;
}

function Fact({ label, children }) {
  return (
    <div className="rounded-2xl bg-[#F4F5F3] px-4 py-3">
      <dt className="text-[0.7rem] font-bold uppercase tracking-[0.06em] text-ink-600">{label}</dt>
      <dd className="mt-0.5 break-words text-[0.95rem] font-semibold">{children || "—"}</dd>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Chips({ items }) {
  if (!items?.length) return <p className="text-sm text-ink-600">—</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li key={item} className="rounded-full bg-[#F4F5F3] px-3 py-1 text-sm font-semibold">
          {item}
        </li>
      ))}
    </ul>
  );
}

function DocumentCard({ title, doc }) {
  const safe = useSafeDocument(doc?.dataUrl);
  const blocked = Boolean(doc?.dataUrl) && !safe;

  return (
    <article className="overflow-hidden rounded-[1.6rem] bg-white shadow-card">
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <h3 className="font-extrabold">{title}</h3>
          <p className="mt-0.5 truncate text-sm text-ink-600">{doc?.name || (doc?.dataUrl ? "Fichier joint" : "Non fourni")}</p>
        </div>
        {safe && (
          <div className="flex shrink-0 gap-2">
            <a
              href={safe.url}
              target="_blank"
              rel="noopener noreferrer"
              className="pressable grid size-11 place-items-center rounded-2xl bg-[#F4F5F3]"
              aria-label={`Ouvrir ${title}`}
            >
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
            <a
              href={safe.url}
              download={doc.name || title}
              className="pressable grid size-11 place-items-center rounded-2xl bg-[#F4F5F3]"
              aria-label={`Télécharger ${title}`}
            >
              <Download className="size-4" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
      <div className="px-4 pb-4">
        {blocked ? (
          <p className="rounded-2xl bg-coral-100 px-4 py-3 text-sm font-medium text-coral-800" role="alert">
            Format non reconnu. Cette pièce est bloquée par sécurité.
          </p>
        ) : !safe ? (
          <p className="rounded-2xl border border-dashed border-ink-900/15 px-4 py-6 text-center text-sm text-ink-600">Document non fourni</p>
        ) : safe.mime.startsWith("image/") ? (
          <img src={safe.url} alt={title} className="mx-auto max-h-80 w-full rounded-2xl object-contain" />
        ) : safe.mime === "application/pdf" ? (
          <iframe title={title} src={safe.url} className="h-80 w-full rounded-2xl bg-[#F4F5F3]" />
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-2xl bg-[#F4F5F3] px-4 py-8 text-ink-600">
            <FileText className="size-8" aria-hidden="true" />
            <p className="text-sm">Ouvrez ou téléchargez le fichier pour le lire.</p>
          </div>
        )}
      </div>
    </article>
  );
}

function Dossier() {
  const router = useRouter();
  const id = useSearchParams().get("id");
  const { data, error, loading } = useLoad(
    () => (id ? api.adminProvider(id) : Promise.reject(new Error("Dossier introuvable."))),
    [id],
  );
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const item = data?.item;
  const docs = item?.documents || {};
  const provided = DOCUMENTS.filter(([key]) => docs[key]?.dataUrl).length;
  const domain = domainOf(item?.domain, item?.domain);
  const status = PROVIDER_STATUS[item?.status] || PROVIDER_STATUS.pending;
  const composed = [item?.lastName, item?.middleName, item?.firstName].filter(Boolean).join(" ");
  const zones = Array.isArray(item?.zones) ? item.zones.filter(Boolean) : [];
  const languages = Array.isArray(item?.languages) ? item.languages.filter(Boolean) : [];
  const skills = Array.isArray(item?.skills) ? item.skills.filter(Boolean) : [];
  const photo = docs.photo?.dataUrl && SAFE_DOC.test(docs.photo.dataUrl) && docs.photo.dataUrl.startsWith("data:image/") ? docs.photo.dataUrl : "";

  const decide = async (next) => {
    if (!item) return;
    if (next === "rejected" && !window.confirm(`Refuser le dossier de ${item.user?.fullName || "ce prestataire"} ?`)) return;
    setBusy(next);
    setActionError("");
    try {
      await api.setProviderStatus(item.id, next);
      success();
      router.replace("/admin/prestataires/");
    } catch (err) {
      setActionError(err.message);
      setBusy("");
    }
  };

  if (loading) return <Skeleton rows={4} />;
  if (!item) return <Alert>{error || "Dossier introuvable."}</Alert>;

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          {photo ? (
            <img src={photo} alt="" className="size-16 shrink-0 rounded-[1.35rem] object-cover" />
          ) : (
            <IconTile icon={domain.icon} size="lg" />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h2 className="truncate text-[1.15rem] font-extrabold tracking-tight">{composed || item.user?.fullName}</h2>
              <Badge tone={status.tone}>{status.label}</Badge>
            </div>
            <p className="mt-0.5 truncate text-[0.95rem] font-semibold text-brand-700">{item.metier || domain.name}</p>
            <p className="mt-0.5 text-sm text-ink-600">
              Candidature du {formatDate(item.createdAt)}
              {item.reference ? ` · ${item.reference}` : ""}
            </p>
          </div>
        </div>
        <p className="text-sm font-semibold text-ink-600">
          {provided} / {DOCUMENTS.length} pièces jointes au dossier.
        </p>
      </Card>

      <Alert>{actionError}</Alert>

      <Section title="Pièces fournies">
        <div className="grid gap-4 lg:grid-cols-2">
          {DOCUMENTS.map(([key, title]) => (
            <DocumentCard key={key} title={title} doc={docs[key]} />
          ))}
        </div>
      </Section>

      <Section title="Identité">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Nom">{item.lastName}</Fact>
          <Fact label="Post-nom">{item.middleName}</Fact>
          <Fact label="Prénom">{item.firstName}</Fact>
          <Fact label="Genre">{named("gender", item.gender)}</Fact>
          <Fact label="État civil">{named("maritalStatus", item.maritalStatus)}</Fact>
          <Fact label="Lieu de naissance">{item.birthPlace}</Fact>
          <Fact label="Date de naissance">{formatDate(item.birthDate)}</Fact>
          <Fact label="Religion">{named("religion", item.religion)}</Fact>
        </dl>
      </Section>

      <Section title="Pièce d’identité">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Type">{named("idType", item.idType)}</Fact>
          <Fact label="Délivrée le">{formatDate(item.idIssuedAt)}</Fact>
          <Fact label="Expire le">{formatDate(item.idExpiresAt)}</Fact>
        </dl>
      </Section>

      <Section title="Coordonnées">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="E-mail">{item.user?.email}</Fact>
          <Fact label="Téléphone">{item.user?.phone}</Fact>
          <Fact label="Commune">{item.user?.commune}</Fact>
          <Fact label="Adresse">{item.user?.address}</Fact>
        </dl>
      </Section>

      <Section title="Contact d’urgence">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Nom">{item.emergencyName}</Fact>
          <Fact label="Téléphone">{item.emergencyPhone}</Fact>
          <Fact label="Relation">{named("emergencyRelation", item.emergencyRelation)}</Fact>
        </dl>
      </Section>

      <Section title="Candidature">
        <dl className="grid gap-3 sm:grid-cols-2">
          <Fact label="Pôle">{domain.name}</Fact>
          <Fact label="Métier">{item.metier}</Fact>
          <Fact label="Expérience">{experienceLabel(item.experience)}</Fact>
          <Fact label="Disponibilité">{named("availability", item.availability)}</Fact>
          <Fact label="Paiement">{named("payoutMethod", item.payoutMethod)}</Fact>
          <Fact label="Compte de paiement">{item.payoutAccount}</Fact>
        </dl>
        {item.bio && <p className="whitespace-pre-wrap rounded-2xl bg-white p-4 text-sm leading-relaxed shadow-card">{item.bio}</p>}
        <div>
          <p className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.06em] text-ink-600">Zones</p>
          <Chips items={zones} />
        </div>
        <div>
          <p className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.06em] text-ink-600">Langues</p>
          <Chips items={languages} />
        </div>
        <div>
          <p className="mb-2 text-[0.7rem] font-bold uppercase tracking-[0.06em] text-ink-600">Compétences</p>
          <Chips items={skills} />
        </div>
      </Section>

      {item.status === "pending" && (
        <div className="grid grid-cols-2 gap-3">
          <Button variant="outline" loading={busy === "rejected"} disabled={!!busy} onClick={() => decide("rejected")}>
            <X className="size-5" aria-hidden="true" /> Refuser
          </Button>
          <Button loading={busy === "approved"} disabled={!!busy} onClick={() => decide("approved")}>
            <Check className="size-5" aria-hidden="true" /> Valider
          </Button>
        </div>
      )}
    </div>
  );
}

export default function ProviderDossierPage() {
  return (
    <>
      <Header back="/admin/prestataires/" title="Dossier" subtitle="Pièces et informations avant validation." />
      <Screen>
        <Suspense fallback={<Skeleton rows={4} />}>
          <Dossier />
        </Suspense>
      </Screen>
    </>
  );
}
