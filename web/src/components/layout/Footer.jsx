"use client";

import { Link } from "@/lib/router";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { InstagramIcon } from "../ui/InstagramIcon";
import { AndroidIcon, AppleIcon } from "../ui/PlatformIcons";
import { ADDRESS, CITY, EMAIL, PHONE, PHONE_HREF, SOCIAL, WHATSAPP_HREF } from "../../data/site";
import { APK_URL, APP_INSTALL } from "../../lib/appLinks";

/*
 * Pied de page compact : un bandeau vert SaaCare avec la marque et les contacts, trois colonnes
 * de liens toujours ouvertes, et une barre de copyright. Pas de décor : il ne doit pas
 * concurrencer l'appel à l'action de la page.
 */

const YEAR = new Date().getFullYear();
const SOCIAL_ICONS = { instagram: InstagramIcon };

const COLUMNS = [
  {
    title: "Plateforme",
    links: [
      { to: "/comment-ca-marche", label: "Comment ça marche" },
      { to: "/trouver-un-prestataire", label: "Trouver un prestataire" },
      { to: "/devenir-prestataire", label: "Devenir prestataire" },
      { to: "/a-propos", label: "À propos" },
      { to: "/aide", label: "FAQ" },
    ],
  },
  {
    title: "Assistance",
    links: [
      { to: "/contact", label: "Nous contacter" },
      { to: "/aide", label: "Centre d'aide" },
      { to: "/inscription", label: "S’inscrire" },
      { to: "/inscription/prestataire", label: "Candidature prestataire" },
      { to: "/login", label: "Espace membre" },
    ],
  },
  {
    title: "Légal",
    links: [
      { to: "/mentions-legales", label: "Mentions légales" },
      { to: "/cgu", label: "Conditions d'utilisation" },
      { to: "/confidentialite", label: "Confidentialité" },
    ],
  },
];

const CONTACT = [
  { icon: Phone, label: PHONE, href: PHONE_HREF },
  { icon: MessageCircle, label: "WhatsApp", href: WHATSAPP_HREF, external: true },
  { icon: Mail, label: EMAIL, href: `mailto:${EMAIL}` },
  { icon: MapPin, label: `${ADDRESS}, ${CITY}` },
];

export default function Footer() {
  return (
    <footer className="bg-teal-800 pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-white xl:pb-20">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="grid grid-cols-2 gap-x-5 gap-y-7 py-8 sm:gap-8 sm:py-10 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-10 lg:py-12">
          {/* Marque et contacts. */}
          <div className="col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex" aria-label="SaaCare, accueil">
              <img src="/logo-1.png" alt="" width={2480} height={781} loading="lazy" className="h-8 w-auto" />
            </Link>
            <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-[0.85rem] text-white/75 sm:mt-5 sm:flex-col sm:flex-nowrap">
              {CONTACT.map(({ icon: Icon, label, href, external }) => (
                <li key={label} className={`flex items-start gap-2 sm:gap-2.5 ${href ? "" : "w-full sm:w-auto"}`}>
                  <Icon className="mt-0.5 size-4 shrink-0 text-gold-500" aria-hidden="true" />
                  {href ? (
                    <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className="transition-colors hover:text-white">
                      {label}
                    </a>
                  ) : (
                    <span>{label}</span>
                  )}
                </li>
              ))}
            </ul>
            {/* Obtenir l'application : APK Android (téléchargement direct) ; sur iOS, l'app web installable. */}
            <div className="mt-5 grid max-w-md grid-cols-2 gap-2">
              <a
                href={APK_URL}
                download="SaaCare.apk"
                className="flex h-12 min-w-0 items-center gap-2 rounded-xl bg-white px-2.5 text-teal-700 transition-colors hover:bg-paper-100"
              >
                <AndroidIcon className="size-[1.4rem] shrink-0 text-[#3ddc84]" />
                <span className="min-w-0 leading-tight">
                  <span className="block text-[0.68rem] font-medium text-ink-600">Télécharger</span>
                  <span className="block truncate text-[0.84rem] font-semibold">version Android</span>
                </span>
              </a>
              <a
                href={APP_INSTALL}
                className="flex h-12 min-w-0 items-center gap-2 rounded-xl bg-white/10 px-2.5 text-white ring-1 ring-white/25 transition-colors hover:bg-white/15"
              >
                <AppleIcon className="size-[1.4rem] shrink-0" />
                <span className="min-w-0 leading-tight">
                  <span className="block text-[0.68rem] font-medium text-white/65">Télécharger</span>
                  <span className="block truncate text-[0.84rem] font-semibold">version iOS</span>
                </span>
              </a>
            </div>
            <p className="mt-2 text-[0.72rem] text-white/50">Sur iPhone, l’app s’installe depuis Safari sur l’écran d’accueil.</p>
          </div>

          {COLUMNS.map((col, ci) => (
            // Mobile : les deux premières colonnes côte à côte, « Légal » en ligne sur toute la largeur.
            <nav key={col.title} aria-label={col.title} className={ci === 2 ? "col-span-2 sm:col-span-1" : ""}>
              <h2 className="font-display text-[1rem] font-semibold">{col.title}</h2>
              <ul className={`mt-3 flex gap-1.5 ${ci === 2 ? "flex-row flex-wrap gap-x-4 sm:flex-col sm:gap-x-0" : "flex-col"}`}>
                {col.links.map((l) => (
                  <li key={`${col.title}-${l.label}`}>
                    <Link to={l.to} className="text-[0.88rem] text-white/70 transition-colors hover:text-white">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 py-4 text-[0.78rem] text-white/55 sm:py-5 sm:text-[0.8rem]">
          <p>© {YEAR} SaaCare RDC. Tous droits réservés.</p>
          {SOCIAL.length > 0 && (
            <div className="flex items-center gap-2">
              {SOCIAL.map(({ id, label, href }) => {
                const Icon = SOCIAL_ICONS[id];
                return (
                  <a
                    key={id}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${label} SaaCare`}
                    title={label}
                    className="grid size-9 place-items-center rounded-lg bg-white/8 text-white/75 transition-colors hover:bg-white/15 hover:text-white"
                  >
                    {Icon ? <Icon className="size-4" aria-hidden="true" /> : label[0]}
                  </a>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
