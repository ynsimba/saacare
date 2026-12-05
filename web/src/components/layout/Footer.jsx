"use client";

import { Link } from "@/lib/router";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { InstagramIcon } from "../ui/InstagramIcon";
import { ADDRESS, CITY, EMAIL, PHONE, PHONE_HREF, SOCIAL, WHATSAPP_HREF } from "../../data/site";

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
    <footer className="bg-teal-800 pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-white xl:pb-0">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-10 lg:py-12">
          {/* Marque et contacts. */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="inline-flex" aria-label="SaaCare, accueil">
              <img src="/logo-1.png" alt="" width={2480} height={781} loading="lazy" className="h-8 w-auto" />
            </Link>
            <ul className="mt-5 flex flex-col gap-2 text-[0.85rem] text-white/75">
              {CONTACT.map(({ icon: Icon, label, href, external }) => (
                <li key={label} className="flex items-start gap-2.5">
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
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className="font-display text-[1rem] font-semibold">{col.title}</h2>
              <ul className="mt-3 flex flex-col gap-1.5">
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

        <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 py-5 text-[0.8rem] text-white/55 sm:flex-row">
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
