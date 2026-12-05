import { Baby, BookOpen, Car, GraduationCap, HandHeart, Handshake, House, Wrench } from "lucide-react";

export const DOMAINS = {
  "kids-care": { name: "Kids Care", icon: Baby },
  wale: { name: "Walé", icon: HandHeart },
  home: { name: "Home", icon: House },
  driver: { name: "Driver", icon: Car },
  tutora: { name: "Tutora", icon: BookOpen },
  assist: { name: "Assist", icon: Handshake },
  academy: { name: "Academy", icon: GraduationCap },
};

/** Service d'une commande (icône de secours : clé). */
export const domainOf = (slug, fallbackName) => DOMAINS[slug] || { name: fallbackName || slug || "Service", icon: Wrench };

export const ORDER_STATUS = {
  nouvelle: { label: "En recherche", tone: "bg-flame-100 text-flame-500" },
  proposee: { label: "Proposée", tone: "bg-flame-100 text-flame-500" },
  confirmee: { label: "Confirmée", tone: "bg-leaf-100 text-brand-700" },
  programmee: { label: "Programmée", tone: "bg-leaf-100 text-brand-700" },
  en_cours: { label: "En cours", tone: "bg-brand-700 text-white" },
  terminee: { label: "Terminée", tone: "bg-ink-900/[0.07] text-ink-900" },
  annulee: { label: "Annulée", tone: "bg-coral-100 text-coral-800" },
};

export const PAYOUT_STATUS = {
  a_verser: { label: "À recevoir", tone: "bg-flame-100 text-flame-500" },
  verse: { label: "Reçu", tone: "bg-leaf-100 text-brand-700" },
  annule: { label: "Annulé", tone: "bg-coral-100 text-coral-800" },
};

export const PROVIDER_STATUS = {
  pending: { label: "À valider", tone: "bg-flame-100 text-flame-500" },
  approved: { label: "Validé", tone: "bg-leaf-100 text-brand-700" },
  rejected: { label: "Refusé", tone: "bg-coral-100 text-coral-800" },
  suspended: { label: "Suspendu", tone: "bg-ink-900/[0.07] text-ink-900" },
  banned: { label: "Banni", tone: "bg-coral-100 text-coral-800" },
};

export const COMMUNES = [
  "Bandalungwa", "Barumbu", "Bumbu", "Gombe", "Kalamu", "Kasa-Vubu", "Kimbanseke", "Kinshasa", "Kintambo", "Kisenso",
  "Lemba", "Limete", "Lingwala", "Makala", "Maluku", "Masina", "Matete", "Mont-Ngafula", "Ndjili", "Ngaba", "Ngaliema",
  "Ngiri-Ngiri", "Nsele", "Selembao",
];

/* Devise d'affichage, réglée dans Paramètres (admin). Les montants restent stockés en CDF. */
const CURRENCY_KEY = "saacare_currency";
let currency = { code: "CDF", rate: 2800 };
try {
  const saved = typeof localStorage !== "undefined" && JSON.parse(localStorage.getItem(CURRENCY_KEY) || "null");
  if (saved?.code) currency = { code: saved.code === "USD" ? "USD" : "CDF", rate: Number(saved.rate) > 0 ? Number(saved.rate) : 2800 };
} catch {
  /* stockage indisponible */
}

/** Met à jour la devise (renvoie vrai si elle a changé). */
export function setCurrency(code, rate) {
  const next = { code: code === "USD" ? "USD" : "CDF", rate: Number(rate) > 0 ? Number(rate) : currency.rate };
  const changed = next.code !== currency.code || next.rate !== currency.rate;
  currency = next;
  try {
    localStorage.setItem(CURRENCY_KEY, JSON.stringify(next));
  } catch {
    /* stockage indisponible */
  }
  return changed;
}

export const currencyCode = () => currency.code;

/** Montant (stocké en CDF) affiché dans la devise choisie. */
export function cdf(n) {
  if (n == null) return "—";
  if (currency.code === "USD") {
    return `${(Number(n) / currency.rate).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} $`;
  }
  return `${Number(n).toLocaleString("fr-FR")} CDF`;
}

export function shortDate(iso) {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}

export function longDate(iso) {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export function timeAgo(iso) {
  if (!iso) return "";
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "à l’instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  if (s < 604800) return `il y a ${Math.floor(s / 86400)} j`;
  return shortDate(iso);
}

export const firstName = (name = "") => name.split(/\s+/)[0] || "";
export const initials = (name = "") =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

/** Écran de l’application correspondant au lien d’une notification (chemins du site). */
export function appLink(link, role) {
  if (!link) return null;
  const m = link.match(/commandes?\/(\d+)/);
  if (role === "client") return m ? `/client/commande/?id=${m[1]}` : "/client/commandes/";
  if (role === "admin") {
    if (/versement/.test(link)) return "/admin/versements/";
    if (/prestataire/.test(link)) return "/admin/prestataires/";
    if (/avis/.test(link)) return "/admin/avis/";
    return m ? `/admin/commande/?id=${m[1]}` : "/admin/commandes/";
  }
  if (/gains|versement/.test(link)) return "/pro/gains/";
  if (/mission/.test(link)) return m ? `/pro/mission/?id=${m[1]}` : "/pro/missions/";
  return "/pro/";
}
