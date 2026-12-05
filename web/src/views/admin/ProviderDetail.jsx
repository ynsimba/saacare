"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Award,
  BriefcaseBusiness,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  FileText,
  FileX,
  FolderOpen,
  HeartPulse,
  IdCard,
  Languages,
  Mail,
  MapPin,
  MapPinned,
  Phone,
  ShieldAlert,
  Sparkles,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { Alert, Button, Header, Screen, Skeleton } from "@/app-ui/components/ui";
import { api } from "@/app-ui/lib/api";
import { useLoad } from "@/app-ui/lib/useLoad";
import { domainOf, PROVIDER_STATUS } from "@/app-ui/lib/format";
import { success } from "@/app-ui/lib/native";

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

const LABEL = "text-[0.68rem] font-bold uppercase tracking-[0.07em] text-ink-600";

/** Panneau de la fiche : en-tête avec icône, titre et information complémentaire à droite. */
function Panel({ icon: Icon, title, aside, children, className = "" }) {
  return (
    <section className={`min-w-0 rounded-[1.4rem] bg-white p-4 shadow-card sm:p-5 ${className}`}>
      <header className="mb-4 flex items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-leaf-100 text-brand-700">
          <Icon className="size-[1.1rem]" aria-hidden="true" />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-[1.02rem] font-extrabold tracking-tight">{title}</h2>
        {aside}
      </header>
      {children}
    </section>
  );
}

/** Donnée de la fiche : libellé discret au-dessus, valeur lisible. */
function Fact({ label, children, wide = false }) {
  return (
    <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
      <dt className={LABEL}>{label}</dt>
      <dd className="mt-1 text-[0.95rem] font-semibold [overflow-wrap:anywhere]">{children || <span className="text-ink-900/30">—</span>}</dd>
    </div>
  );
}

function FactGrid({ children }) {
  return <dl className="grid grid-cols-2 gap-x-5 gap-y-4">{children}</dl>;
}

/** Ligne de contact cliquable (appel, e-mail) avec copie rapide. */
function ContactRow({ icon: Icon, label, value, href }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* presse-papiers indisponible : rien à faire */
    }
  };
  const body = (
    <>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#F4F5F3] text-brand-700">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block ${LABEL}`}>{label}</span>
        <span className={`block truncate text-[0.95rem] font-semibold ${value ? "" : "text-ink-900/30"}`}>{value || "Non renseigné"}</span>
      </span>
    </>
  );
  return (
    <li className="flex items-center gap-1">
      {value && href ? (
        <a href={href} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1.5 -m-1.5 hover:bg-brand-700/[0.04]">
          {body}
        </a>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-3">{body}</span>
      )}
      {value && (
        <button
          type="button"
          onClick={copy}
          className="app-pressable grid size-8 shrink-0 place-items-center rounded-full text-ink-600 hover:bg-[#F4F5F3]"
          aria-label={`Copier ${label.toLowerCase()}`}
        >
          {copied ? <Check className="size-4 text-brand-700" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
        </button>
      )}
    </li>
  );
}

function Chips({ items, empty = "Non renseigné" }) {
  if (!items?.length) return <p className="text-sm text-ink-900/35">{empty}</p>;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <li key={item} className="rounded-full bg-[#F4F5F3] px-3 py-1 text-[0.85rem] font-semibold">
          {item}
        </li>
      ))}
    </ul>
  );
}

function KeyStat({ icon: Icon, label, value }) {
  return (
    <div className="min-w-0 rounded-2xl bg-[#F4F5F3] p-3.5">
      <Icon className="size-[1.1rem] text-brand-700" aria-hidden="true" />
      <p className={`mt-2 ${LABEL}`}>{label}</p>
      <p className="mt-0.5 truncate text-[0.95rem] font-extrabold">{value || "—"}</p>
    </div>
  );
}

function ageOf(iso) {
  if (!iso) return null;
  const d = new Date(String(iso).length === 10 ? `${iso}T12:00:00` : iso);
  if (Number.isNaN(d.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - d.getFullYear();
  if (now < new Date(now.getFullYear(), d.getMonth(), d.getDate())) age -= 1;
  return age >= 0 && age < 120 ? age : null;
}

/** État de la pièce d'identité d'après sa date d'expiration. */
function idValidity(expiresAt) {
  if (!expiresAt) return null;
  const end = new Date(String(expiresAt).length === 10 ? `${expiresAt}T23:59:59` : expiresAt);
  if (Number.isNaN(end.getTime())) return null;
  const days = Math.floor((end - Date.now()) / 86400000);
  if (days < 0) return { label: "Expirée", tone: "bg-coral-100 text-coral-800" };
  if (days <= 90) return { label: "Expire bientôt", tone: "bg-flame-100 text-flame-500" };
  return { label: "Valide", tone: "bg-leaf-100 text-brand-700" };
}

function Pill({ tone, children }) {
  return <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[0.75rem] font-bold ${tone}`}>{children}</span>;
}

function DocumentTile({ title, doc, safe, onOpen }) {
  const blocked = Boolean(doc?.dataUrl) && !safe;
  const Icon = blocked ? ShieldAlert : safe ? FileText : FileX;
  const label = blocked ? "Format bloqué par sécurité" : safe ? doc?.name || "Fichier joint" : "Non fourni";
  const body = (
    <>
      <span
        className={`grid size-9 shrink-0 place-items-center rounded-xl ${blocked ? "bg-coral-100 text-coral-800" : safe ? "bg-[#F4F5F3] text-brand-700" : "bg-[#F4F5F3] text-ink-900/30"}`}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{title}</span>
        <span className={`block truncate text-xs ${blocked ? "font-semibold text-coral-800" : "text-ink-600"}`}>{label}</span>
      </span>
    </>
  );
  if (!safe) return <li className="flex items-center gap-3 px-2 py-2 opacity-60">{body}</li>;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-brand-700/[0.04]"
        aria-label={`Voir ${title}`}
      >
        {body}
        <ChevronRight className="size-4 shrink-0 text-ink-600" aria-hidden="true" />
      </button>
    </li>
  );
}

/** Visionneuse plein écran intégrée (image ou PDF), avec pièce précédente / suivante et téléchargement. */
function DocumentViewer({ items, index, onIndex, onClose }) {
  const item = items[index];
  const count = items.length;
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") onIndex((index + 1) % count);
      if (e.key === "ArrowLeft") onIndex((index - 1 + count) % count);
    };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [index, count, onClose, onIndex]);
  if (!item || typeof document === "undefined") return null;
  const nav = "app-pressable grid size-11 place-items-center rounded-2xl bg-white/10 text-white hover:bg-white/20";
  return createPortal(
    <div
      className="app-ui pt-safe pb-safe fixed inset-0 z-50 flex flex-col"
      // .app-ui impose un fond clair : la visionneuse garde un voile sombre.
      style={{ background: "rgb(19 32 27 / 0.97)", backdropFilter: "blur(6px)" }}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <div className="flex items-center gap-3 px-4 py-3 text-white">
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold">{item.title}</p>
          <p className="truncate text-xs text-white/70">
            {item.name} · {index + 1} / {count}
          </p>
        </div>
        <a href={item.safe.url} download={item.name} className={nav} aria-label={`Télécharger ${item.title}`}>
          <Download className="size-5" aria-hidden="true" />
        </a>
        <button type="button" onClick={onClose} className={nav} aria-label="Fermer" autoFocus>
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
      <div className="relative flex min-h-0 flex-1 items-center justify-center px-3 pb-20 sm:px-16 sm:pb-4">
        {item.safe.mime.startsWith("image/") ? (
          <img src={item.safe.url} alt={item.title} className="max-h-full max-w-full rounded-xl object-contain" />
        ) : (
          <iframe title={item.title} src={item.safe.url} className="size-full max-w-4xl rounded-xl bg-white" />
        )}
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => onIndex((index - 1 + count) % count)}
              className={`${nav} absolute bottom-4 left-4 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2`}
              aria-label="Pièce précédente"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onIndex((index + 1) % count)}
              className={`${nav} absolute bottom-4 right-4 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2`}
              aria-label="Pièce suivante"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

function DocumentCard({ title, doc, onSafe, onOpen }) {
  const safe = useSafeDocument(doc?.dataUrl);
  useEffect(() => onSafe(safe), [safe, onSafe]);
  return <DocumentTile title={title} doc={doc} safe={safe} onOpen={onOpen} />;
}

/** Pièces du dossier : liste des noms + visionneuse intégrée (plus d'ouverture dans un autre onglet). */
function DocumentGallery({ docs }) {
  const [safeByKey, setSafeByKey] = useState({});
  const [openKey, setOpenKey] = useState(null);
  const setters = useMemo(
    () => Object.fromEntries(DOCUMENTS.map(([key]) => [key, (safe) => setSafeByKey((m) => (m[key] === safe ? m : { ...m, [key]: safe }))])),
    [],
  );
  const viewable = DOCUMENTS.filter(([key]) => safeByKey[key]).map(([key, title]) => ({
    key,
    title,
    name: docs[key]?.name || title,
    safe: safeByKey[key],
  }));
  const index = viewable.findIndex((v) => v.key === openKey);
  const close = useCallback(() => setOpenKey(null), []);
  const go = useCallback((i) => setOpenKey(viewable[i]?.key ?? null), [viewable]);
  return (
    <>
      <ul className="-mx-2 -my-1 flex flex-col gap-0.5">
        {DOCUMENTS.map(([key, title]) => (
          <DocumentCard key={key} title={title} doc={docs[key]} onSafe={setters[key]} onOpen={() => setOpenKey(key)} />
        ))}
      </ul>
      {index >= 0 && <DocumentViewer items={viewable} index={index} onIndex={go} onClose={close} />}
    </>
  );
}

const STATUS_DOT = {
  pending: "bg-flame-500",
  approved: "bg-leaf-400",
  rejected: "bg-coral-500",
  suspended: "bg-white/60",
  banned: "bg-coral-500",
};

function BannerStat({ label, children }) {
  return (
    <div className="min-w-0 px-4 py-3 first:pl-0 sm:px-5">
      <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-white/55">{label}</p>
      <div className="mt-1 truncate text-sm font-bold text-white">{children}</div>
    </div>
  );
}

/** En-tête du dossier : identité du candidat, statut, avancement des pièces et accès au suivi. */
function ProfileBanner({ photo, domain, name, metier, status, createdAt, reference, provided, applicationId }) {
  const meta = PROVIDER_STATUS[status] || PROVIDER_STATUS.pending;
  const DomainIcon = domain.icon;
  const pct = Math.round((provided / DOCUMENTS.length) * 100);
  return (
    <section
      className="relative isolate overflow-hidden rounded-[1.6rem] bg-brand-900 p-5 text-white shadow-card sm:p-6"
      style={{
        backgroundImage:
          "radial-gradient(120% 140% at 100% 0%, rgb(255 255 255 / 0.12) 0%, transparent 55%), linear-gradient(135deg, var(--color-brand-900) 0%, var(--color-brand-700) 100%)",
      }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 -z-10 size-64 rounded-full bg-leaf-400/15 blur-3xl" />
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          {photo ? (
            <img src={photo} alt="" className="size-[4.5rem] shrink-0 rounded-[1.4rem] object-cover ring-4 ring-white/15" />
          ) : (
            <span className="grid size-[4.5rem] shrink-0 place-items-center rounded-[1.4rem] bg-white/10 ring-4 ring-white/10">
              {DomainIcon ? <DomainIcon className="size-8" aria-hidden="true" /> : null}
            </span>
          )}
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-[0.75rem] font-bold ring-1 ring-inset ring-white/15 backdrop-blur">
              <span className={`size-1.5 rounded-full ${STATUS_DOT[status] || STATUS_DOT.pending}`} aria-hidden="true" />
              {meta.label}
            </span>
            <h2 className="mt-1.5 truncate text-[1.45rem] font-extrabold leading-tight tracking-tight sm:text-[1.7rem]">{name}</h2>
            <p className="truncate text-[0.95rem] font-semibold text-leaf-200">
              {metier}
              {domain.name && domain.name !== metier ? <span className="text-white/55"> · {domain.name}</span> : null}
            </p>
          </div>
        </div>
        {applicationId && (
          <Link
            href={`/admin/recrutement/${applicationId}`}
            className="app-pressable inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-brand-800 shadow-sm hover:bg-leaf-50"
          >
            <ClipboardCheck className="size-4" aria-hidden="true" /> Suivre dans Recrutement
          </Link>
        )}
      </div>

      <div className="mt-5 grid grid-cols-2 divide-white/10 border-t border-white/10 sm:grid-cols-3 sm:divide-x">
        <BannerStat label="Candidature">{formatDate(createdAt)}</BannerStat>
        <BannerStat label="Référence">{reference || "—"}</BannerStat>
        <div className="col-span-2 min-w-0 pt-3 sm:col-span-1 sm:px-5 sm:py-3">
          <p className="text-[0.68rem] font-bold uppercase tracking-[0.08em] text-white/55">Pièces jointes</p>
          <div className="mt-1.5 flex items-center gap-3">
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
              <span className="block h-full rounded-full bg-leaf-400" style={{ width: `${pct}%` }} />
            </span>
            <span className="text-sm font-bold tabular-nums">
              {provided} / {DOCUMENTS.length}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Dossier() {
  const router = useRouter();
  const { id } = useParams();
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
      router.replace("/admin/recrutement");
    } catch (err) {
      setActionError(err.message);
      setBusy("");
    }
  };

  if (loading) return <Skeleton rows={4} />;
  if (!item) return <Alert>{error || "Dossier introuvable."}</Alert>;

  return (
    <div className="flex flex-col gap-4">
      <ProfileBanner
        photo={photo}
        domain={domain}
        name={composed || item.user?.fullName}
        metier={item.metier || domain.name}
        status={item.status}
        createdAt={item.createdAt}
        reference={item.reference}
        provided={provided}
        applicationId={item.application?.id}
      />

      <Alert>{actionError}</Alert>

    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
      <div className="flex min-w-0 flex-col gap-4">
        <Panel
          icon={FolderOpen}
          title="Pièces du dossier"
          aside={<Pill tone={provided === DOCUMENTS.length ? "bg-leaf-100 text-brand-700" : "bg-flame-100 text-flame-500"}>{provided} / {DOCUMENTS.length}</Pill>}
        >
          <DocumentGallery docs={docs} />
        </Panel>

        <Panel icon={Phone} title="Coordonnées">
          <ul className="flex flex-col gap-3.5">
            <ContactRow icon={Phone} label="Téléphone" value={item.user?.phone} href={item.user?.phone ? `tel:${item.user.phone}` : ""} />
            <ContactRow icon={Mail} label="E-mail" value={item.user?.email} href={item.user?.email ? `mailto:${item.user.email}` : ""} />
            <ContactRow icon={MapPin} label="Adresse" value={[item.user?.address, item.user?.commune].filter(Boolean).join(", ")} />
          </ul>
        </Panel>

        <Panel
          icon={HeartPulse}
          title="Contact d’urgence"
          aside={item.emergencyRelation ? <Pill tone="bg-[#F4F5F3] text-ink-900">{named("emergencyRelation", item.emergencyRelation)}</Pill> : null}
        >
          <ul className="flex flex-col gap-3.5">
            <ContactRow icon={UserRound} label="Nom" value={item.emergencyName} />
            <ContactRow icon={Phone} label="Téléphone" value={item.emergencyPhone} href={item.emergencyPhone ? `tel:${item.emergencyPhone}` : ""} />
          </ul>
        </Panel>

        {/* Sans candidature (anciens dossiers), décision directe ; sinon, elle passe par les étapes du recrutement. */}
        {item.status === "pending" && !item.application && (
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

      <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 md:items-start">
        <Panel icon={BriefcaseBusiness} title="Profil professionnel" className="md:col-span-2">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <KeyStat icon={BriefcaseBusiness} label="Métier" value={item.metier || domain.name} />
            <KeyStat icon={Award} label="Pôle" value={domain.name} />
            <KeyStat icon={Sparkles} label="Expérience" value={experienceLabel(item.experience)} />
            <KeyStat icon={Clock} label="Disponibilité" value={named("availability", item.availability)} />
          </div>
          {item.bio && (
            <blockquote className="mt-4 whitespace-pre-wrap border-l-[3px] border-leaf-400 pl-4 text-[0.95rem] leading-relaxed text-ink-900/80">
              {item.bio}
            </blockquote>
          )}
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="min-w-0">
              <p className={`mb-2 flex items-center gap-1.5 ${LABEL}`}>
                <MapPinned className="size-3.5" aria-hidden="true" /> Zones d’intervention
              </p>
              <Chips items={zones} />
            </div>
            <div className="min-w-0">
              <p className={`mb-2 flex items-center gap-1.5 ${LABEL}`}>
                <Languages className="size-3.5" aria-hidden="true" /> Langues
              </p>
              <Chips items={languages} />
            </div>
            <div className="min-w-0">
              <p className={`mb-2 flex items-center gap-1.5 ${LABEL}`}>
                <Sparkles className="size-3.5" aria-hidden="true" /> Compétences
              </p>
              <Chips items={skills} />
            </div>
          </div>
        </Panel>

        <Panel icon={UserRound} title="État civil">
          <FactGrid>
            <Fact label="Nom">{item.lastName}</Fact>
            <Fact label="Post-nom">{item.middleName}</Fact>
            <Fact label="Prénom">{item.firstName}</Fact>
            <Fact label="Genre">{item.gender ? named("gender", item.gender) : ""}</Fact>
            <Fact label="Naissance" wide>
              {item.birthDate ? formatDate(item.birthDate) : ""}
              {ageOf(item.birthDate) != null && <span className="text-ink-600"> · {ageOf(item.birthDate)} ans</span>}
              {item.birthPlace && <span className="text-ink-600"> · {item.birthPlace}</span>}
            </Fact>
            <Fact label="État civil">{item.maritalStatus ? named("maritalStatus", item.maritalStatus) : ""}</Fact>
            <Fact label="Religion">{item.religion ? named("religion", item.religion) : ""}</Fact>
          </FactGrid>
        </Panel>

        <div className="grid min-w-0 grid-cols-1 gap-4">
          <Panel
            icon={IdCard}
            title="Pièce d’identité"
            aside={idValidity(item.idExpiresAt) && <Pill tone={idValidity(item.idExpiresAt).tone}>{idValidity(item.idExpiresAt).label}</Pill>}
          >
            <FactGrid>
              <Fact label="Type" wide>{item.idType ? named("idType", item.idType) : ""}</Fact>
              <Fact label="Délivrée le">{item.idIssuedAt ? formatDate(item.idIssuedAt) : ""}</Fact>
              <Fact label="Expire le">{item.idExpiresAt ? formatDate(item.idExpiresAt) : ""}</Fact>
            </FactGrid>
          </Panel>

          <Panel icon={Wallet} title="Versements">
            <FactGrid>
              <Fact label="Moyen">{item.payoutMethod ? named("payoutMethod", item.payoutMethod) : ""}</Fact>
              <Fact label="Compte">{item.payoutAccount}</Fact>
            </FactGrid>
          </Panel>
        </div>
      </div>
    </div>
    </div>
  );
}

export default function ProviderDossierPage() {
  return (
    <>
      <Header back="/admin/prestataires" title="Dossier" subtitle="Pièces et informations du candidat, reprises de sa candidature." />
      <Screen>
        <Suspense fallback={<Skeleton rows={4} />}>
          <Dossier />
        </Suspense>
      </Screen>
    </>
  );
}
