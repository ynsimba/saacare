"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Briefcase, Camera, Check, ChevronRight, Download, Eye, FileText, Loader2, Mail, Phone, X } from "lucide-react";
import { Alert, Badge, Button, Dot, Header, Screen, Skeleton } from "@/components/ui";
import { api } from "@/lib/api";
import { squarePhoto } from "@/lib/image";
import { useLoad } from "@/lib/useLoad";
import { domainOf, initials, ORDER_STATUS, PROVIDER_STATUS, shortDate } from "@/lib/format";
import { success, tap } from "@/lib/native";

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
    planning: "Sur rendez-vous",
  },
  payoutMethod: { mobile_money: "Mobile Money", bank: "Virement", cash: "Espèces" },
  experience: { "moins-2": "Moins de 2 ans", "2-5": "2 à 5 ans", "plus-5": "Plus de 5 ans" },
};

const SAFE_DOC = /^data:(image\/(?:jpeg|png|webp)|application\/pdf);base64,([A-Za-z0-9+/=\s]+)$/;

function named(group, value) {
  if (value == null || value === "") return "";
  return LABELS[group]?.[value] || String(value);
}

function formatDate(iso) {
  if (!iso) return "";
  const d = new Date(String(iso).length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

function experienceLabel(value) {
  if (value == null || value === "") return "";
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

function SectionTitle({ children }) {
  return <h2 className="-mb-1 mt-2 px-1 text-[1.05rem] font-bold text-brand-900">{children}</h2>;
}

/** Carte d'informations : une ligne par champ, les champs vides affichés « Non renseigné ». */
function InfoCard({ rows }) {
  return (
    <dl className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline justify-between gap-4 px-4 py-3">
          <dt className="shrink-0 text-[0.82rem] text-ink-600">{label}</dt>
          <dd className={`min-w-0 break-words text-right text-[0.9rem] ${value ? "font-semibold text-ink-900" : "text-ink-900/40"}`}>{value || "Non renseigné"}</dd>
        </div>
      ))}
    </dl>
  );
}

function Chips({ label, items }) {
  return (
    <div>
      <p className="mb-1.5 px-1 text-[0.8rem] font-semibold text-ink-600">{label}</p>
      {items?.length ? (
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item} className="rounded-full bg-white px-3 py-1.5 text-[0.82rem] font-semibold text-brand-800 ring-1 ring-ink-900/[0.08]">
              {item}
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-1 text-[0.85rem] text-ink-900/40">Non renseigné</p>
      )}
    </div>
  );
}

/** Type de fichier : icône, couleur et libellé court (PDF, JPG, PNG, WEBP). */
const FILE_TYPES = {
  "application/pdf": { label: "PDF", color: "#D93A3A" },
  "image/jpeg": { label: "JPG", color: "#E8890C" },
  "image/png": { label: "PNG", color: "#0F8A5F" },
  "image/webp": { label: "WEBP", color: "#2F6FD6" },
};

function fileType(mime = "") {
  return FILE_TYPES[mime] || { label: (mime.split("/")[1] || "Fichier").toUpperCase(), color: "#5B6B63" };
}

/** Icône de fichier : feuille à coin plié et bandeau coloré portant l'extension (PDF, JPG, PNG, WEBP). */
function FileTypeIcon({ label, color }) {
  const small = label.length > 3;
  return (
    <svg viewBox="0 0 40 48" className="h-11 w-9 shrink-0" aria-hidden="true">
      <path d="M6 1h20l13 13v29a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V5a4 4 0 0 1 4-4z" fill="#fff" stroke="#D7DED9" strokeWidth="1.5" />
      <path d="M26 1v9a4 4 0 0 0 4 4h9" fill="#EEF2EF" stroke="#D7DED9" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="0" y="24" width="32" height="15" rx="3" fill={color} />
      <text x="16" y="34.6" textAnchor="middle" fill="#fff" fontSize={small ? 7.5 : 9} fontWeight="800" fontFamily="inherit" letterSpacing="0.3">
        {label}
      </text>
    </svg>
  );
}

/** Visionneuse plein écran dans l'app : image ou PDF, fermeture par bouton, fond ou Échap. */
function DocumentViewer({ title, safe, name, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const isPdf = safe.mime === "application/pdf";
  return createPortal(
    <div className="fixed inset-0 z-[60] flex flex-col bg-ink-900/85 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className="flex items-center gap-3 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] text-white" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{title}</p>
          <p className="truncate text-[0.78rem] text-white/70">{name}</p>
        </div>
        <a href={safe.url} download={name || title} className="pressable grid size-10 place-items-center rounded-full bg-white/12 ring-1 ring-white/20" aria-label={`Télécharger ${title}`}>
          <Download className="size-4" aria-hidden="true" />
        </a>
        <button type="button" onClick={onClose} className="pressable grid size-10 place-items-center rounded-full bg-white text-ink-900" aria-label="Fermer">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        {isPdf ? (
          <iframe title={title} src={safe.url} className="h-full w-full max-w-4xl rounded-2xl bg-white" />
        ) : (
          <img src={safe.url} alt={title} className="max-h-full max-w-full rounded-2xl bg-white object-contain" />
        )}
      </div>
    </div>,
    document.body,
  );
}

/**
 * Photo de profil publique du prestataire, modifiable par l'admin. Elle s'affiche dans la vitrine,
 * l'app client et l'espace prestataire. Sans photo de profil, on montre la photo d'identité du dossier.
 */
function AvatarPicker({ providerId, name, avatar, fallback, onChange, onError }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const shown = avatar || fallback;

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    onError("");
    try {
      const dataUrl = await squarePhoto(file);
      const res = await api.setProviderAvatar(providerId, dataUrl);
      onChange(res.item?.avatar || dataUrl);
      success();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!window.confirm("Retirer la photo de profil ? La vitrine affichera les initiales.")) return;
    setBusy(true);
    onError("");
    try {
      await api.removeProviderAvatar(providerId);
      onChange("");
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative shrink-0">
      {shown ? (
        <img src={shown} alt={`Photo de ${name}`} className="size-[4.5rem] rounded-full object-cover ring-2 ring-leaf-400/70" />
      ) : (
        <span className="grid size-[4.5rem] place-items-center rounded-full bg-white/15 text-[1.4rem] font-extrabold ring-2 ring-leaf-400/70" aria-hidden="true">
          {initials(name)}
        </span>
      )}
      {busy && (
        <span className="absolute inset-0 grid place-items-center rounded-full bg-ink-900/55">
          <Loader2 className="size-5 animate-spin" aria-label="Envoi en cours" />
        </span>
      )}
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        className="pressable absolute -bottom-1 -right-1 grid size-8 place-items-center rounded-full bg-white text-brand-800 shadow-md ring-2 ring-brand-900/40"
        aria-label={avatar ? "Changer la photo de profil" : "Ajouter une photo de profil"}
        title={avatar ? "Changer la photo de profil" : "Ajouter une photo de profil"}
      >
        <Camera className="size-4" aria-hidden="true" />
      </button>
      {avatar && !busy && (
        <button
          type="button"
          onClick={remove}
          className="pressable absolute -left-1 -top-1 grid size-6 place-items-center rounded-full bg-white/90 text-coral-800 shadow ring-1 ring-ink-900/10"
          aria-label="Retirer la photo de profil"
          title="Retirer la photo de profil"
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={pick} />
    </div>
  );
}

/** Ligne de la liste des pièces : icône du type, nom du fichier, Afficher et Télécharger. */
function DocumentCard({ title, doc }) {
  const safe = useSafeDocument(doc?.dataUrl);
  const blocked = Boolean(doc?.dataUrl) && !safe;
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const type = fileType(safe?.mime);

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      {safe ? (
        <FileTypeIcon label={type.label} color={type.color} />
      ) : (
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-flame-100 text-flame-500" aria-hidden="true">
          <FileText className="size-5" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.92rem] font-bold text-brand-900">{title}</p>
        <p className={`truncate text-[0.78rem] ${safe ? "text-ink-600" : "font-semibold text-flame-500"}`}>
          {safe ? `${doc?.name || "Fichier joint"} · ${type.label}` : blocked ? "Format bloqué par sécurité" : "Non fourni"}
        </p>
      </div>
      {safe && (
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" onClick={() => setOpen(true)} className="pressable flex h-9 items-center gap-1.5 rounded-full bg-leaf-100 px-3 text-[0.8rem] font-semibold text-brand-800" aria-label={`Afficher ${title}`}>
            <Eye className="size-4" aria-hidden="true" />
            <span className="hidden sm:inline">Afficher</span>
          </button>
          <a href={safe.url} download={doc.name || title} className="pressable grid size-9 place-items-center rounded-full bg-paper text-brand-700" aria-label={`Télécharger ${title}`}>
            <Download className="size-4" aria-hidden="true" />
          </a>
        </div>
      )}
      {open && safe && <DocumentViewer title={title} safe={safe} name={doc?.name} onClose={close} />}
    </li>
  );
}

function Dossier() {
  const router = useRouter();
  const id = useSearchParams().get("id");
  const { data, error, loading } = useLoad(() => (id ? api.adminProvider(id) : Promise.reject(new Error("Dossier introuvable."))), [id]);
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const item = data?.item;
  const orders = data?.orders || [];
  const docs = item?.documents || {};
  const provided = DOCUMENTS.filter(([key]) => docs[key]?.dataUrl).length;
  const domain = domainOf(item?.domain, item?.domain);
  const status = PROVIDER_STATUS[item?.status] || PROVIDER_STATUS.pending;
  const composed = [item?.lastName, item?.middleName, item?.firstName].filter(Boolean).join(" ");
  const zones = Array.isArray(item?.zones) ? item.zones.filter(Boolean) : [];
  const languages = Array.isArray(item?.languages) ? item.languages.filter(Boolean) : [];
  const skills = Array.isArray(item?.skills) ? item.skills.filter(Boolean) : [];
  const photo = docs.photo?.dataUrl && SAFE_DOC.test(docs.photo.dataUrl) && docs.photo.dataUrl.startsWith("data:image/") ? docs.photo.dataUrl : "";
  const [avatarOverride, setAvatarOverride] = useState(undefined); // undefined = valeur du serveur
  const avatar = avatarOverride === undefined ? item?.avatar || "" : avatarOverride;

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

  const name = composed || item.user?.fullName || "Prestataire";

  return (
    <div className="flex flex-col gap-4">
      {/* Bureau : identité et pièces à gauche (fixe), informations à droite. */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6">
      {/* Identité : photo du dossier, statut, chiffres clés et contact. */}
      <section className="hero-shell rounded-[2rem] p-5 text-white">
        <div className="flex items-center gap-4">
          <AvatarPicker providerId={item.id} name={name} avatar={avatar} fallback={photo} onChange={setAvatarOverride} onError={setActionError} />
          <div className="min-w-0 flex-1">
            <h2 className="text-[1.2rem] font-bold leading-tight">{name}</h2>
            <p className="mt-0.5 truncate text-[0.85rem] text-white/75">{item.metier || domain.name}</p>
            <div className="mt-2">
              <Badge tone={item.status === "pending" ? "bg-flame-500 text-white" : item.status === "approved" ? "bg-leaf-500 text-white" : "bg-white/15 text-white ring-1 ring-white/25"}>{status.label}</Badge>
            </div>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-3 gap-2 border-t border-white/15 pt-4">
          {[
            ["Pièces", `${provided} / ${DOCUMENTS.length}`],
            ["Note", item.rating ? `${Number(item.rating).toFixed(1)} ★` : "–"],
            ["Missions", item.missions ?? 0],
          ].map(([k, v]) => (
            <div key={k} className="flex min-w-0 flex-col-reverse rounded-2xl bg-white/[0.07] p-2.5 ring-1 ring-white/10">
              <dt className="text-[0.68rem] text-white/70">{k}</dt>
              <dd className="truncate text-[1rem] font-bold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[0.75rem] text-white/65">
          Candidature du {formatDate(item.createdAt) || "—"}
          {item.reference ? `, réf. ${item.reference}` : ""}
        </p>
        {(item.user?.phone || item.user?.email) && (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {item.user?.phone && (
              <a href={`tel:${item.user.phone}`} className="pressable flex h-11 items-center justify-center gap-2 rounded-full bg-white text-[0.88rem] font-semibold text-brand-800">
                <Phone className="size-4" aria-hidden="true" />
                Appeler
              </a>
            )}
            {item.user?.email && (
              <a href={`mailto:${item.user.email}`} className="pressable flex h-11 items-center justify-center gap-2 rounded-full bg-white/12 text-[0.88rem] font-semibold ring-1 ring-white/20">
                <Mail className="size-4" aria-hidden="true" />
                E-mail
              </a>
            )}
          </div>
        )}
      </section>

      <Alert>{actionError}</Alert>

      <SectionTitle>Pièces du dossier</SectionTitle>
      <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card lg:rounded-2xl">
        {DOCUMENTS.map(([key, title]) => (
          <DocumentCard key={key} title={title} doc={docs[key]} />
        ))}
      </ul>

      </div>
      <div className="flex min-w-0 flex-col gap-4">
      <SectionTitle>Identité</SectionTitle>
      <InfoCard
        rows={[
          ["Nom", item.lastName],
          ["Post-nom", item.middleName],
          ["Prénom", item.firstName],
          ["Genre", named("gender", item.gender)],
          ["État civil", named("maritalStatus", item.maritalStatus)],
          ["Né(e) à", item.birthPlace],
          ["Date de naissance", formatDate(item.birthDate)],
          ["Religion", named("religion", item.religion)],
        ]}
      />

      <SectionTitle>Pièce d’identité</SectionTitle>
      <InfoCard
        rows={[
          ["Type", named("idType", item.idType)],
          ["Délivrée le", formatDate(item.idIssuedAt)],
          ["Expire le", formatDate(item.idExpiresAt)],
        ]}
      />

      <SectionTitle>Coordonnées</SectionTitle>
      <InfoCard
        rows={[
          ["E-mail", item.user?.email],
          ["Téléphone", item.user?.phone],
          ["Commune", item.user?.commune],
          ["Adresse", item.user?.address],
        ]}
      />

      <SectionTitle>Contact d’urgence</SectionTitle>
      <InfoCard
        rows={[
          ["Nom", item.emergencyName],
          ["Téléphone", item.emergencyPhone],
          ["Relation", named("emergencyRelation", item.emergencyRelation)],
        ]}
      />

      <SectionTitle>Candidature</SectionTitle>
      <InfoCard
        rows={[
          ["Pôle", domain.name],
          ["Métier", item.metier],
          ["Expérience", experienceLabel(item.experience)],
          ["Disponibilité", named("availability", item.availability)],
          ["Paiement", named("payoutMethod", item.payoutMethod)],
          ["Compte de paiement", item.payoutAccount],
        ]}
      />
      {item.bio && <p className="whitespace-pre-wrap rounded-[1.6rem] bg-white p-4 text-[0.9rem] leading-relaxed text-ink-900/80 shadow-card">{item.bio}</p>}
      <div className="flex flex-col gap-3 rounded-[1.6rem] bg-white/60 p-4 ring-1 ring-ink-900/[0.06]">
        <Chips label="Zones d’intervention" items={zones} />
        <Chips label="Langues" items={languages} />
        <Chips label="Compétences" items={skills} />
      </div>

      {orders.length > 0 && (
        <>
          <SectionTitle>Missions récentes</SectionTitle>
          <ul className="divide-y divide-ink-900/[0.06] overflow-hidden rounded-[1.6rem] bg-white shadow-card">
            {orders.slice(0, 5).map((o) => {
              const d = domainOf(o.domain, o.domain);
              return (
                <li key={o.id}>
                  <Link href={`/admin/commande/?id=${o.id}`} onClick={() => tap()} className="pressable flex items-center gap-3 px-4 py-3.5">
                    <Dot icon={d.icon || Briefcase} size="size-10" tone="bg-leaf-100 text-brand-700" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.92rem] font-semibold text-brand-900">{o.metier || d.name}</span>
                      <span className="block truncate text-[0.76rem] text-ink-600">
                        {o.client?.fullName || "Client"}
                        {o.desiredDate ? `, le ${shortDate(o.desiredDate)}` : ""}
                      </span>
                    </span>
                    <span className="shrink-0 text-[0.72rem] font-semibold text-brand-700">{ORDER_STATUS[o.status]?.label || o.status}</span>
                    <ChevronRight className="size-4 shrink-0 text-ink-900/30" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}

      </div>
      </div>

      {/* Décision : toujours à portée, au-dessus de la barre d'onglets. */}
      {item.status === "pending" && (
        <div className="sticky bottom-[calc(var(--safe-bottom)+5.25rem)] z-20 -mx-5 mt-2 bg-gradient-to-t from-paper via-paper/90 to-transparent px-5 pb-1 pt-5 lg:bottom-6 lg:mx-0 lg:px-0">
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" loading={busy === "rejected"} disabled={!!busy} onClick={() => decide("rejected")} icon={X} iconAnim="">
              Refuser
            </Button>
            <Button variant="solid" loading={busy === "approved"} disabled={!!busy} onClick={() => decide("approved")} icon={Check} iconAnim="icon-draw">
              Valider
            </Button>
          </div>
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
