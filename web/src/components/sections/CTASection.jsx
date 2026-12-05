"use client";

import { ArrowRight, MessageCircle } from "lucide-react";
import { Link } from "@/lib/router";
import Reveal from "../ui/Reveal";
import { WHATSAPP_HREF } from "../../data/site";

/**
 * Appel à l'action de fin de page, sur le vert SaaCare : titre, phrase d'appui, action principale,
 * action secondaire et WhatsApp. Même langage que l'appel final de l'accueil.
 * (eyebrow reste accepté pour compatibilité ; il n'est plus affiché.)
 */
export default function CTASection({
  eyebrow: _eyebrow,
  title = "Le bon service, au bon moment.",
  subtitle = "Recherche sans inscription, agents vérifiés en 7 étapes, remplacement sous 24 heures.",
  primaryTo = "/prestataires",
  primaryLabel = "Demander un prestataire",
  secondaryTo = "/devenir-prestataire",
  secondaryLabel = "Devenir prestataire",
}) {
  return (
    <section aria-label="Commencer" className="bg-paper-100 px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
      <Reveal variant="fade" duration={0.45} className="mx-auto max-w-6xl rounded-[1.75rem] bg-teal-700 px-6 py-12 text-center text-white sm:px-12 sm:py-16">
        <h2 className="mx-auto max-w-3xl text-balance font-display text-[clamp(1.9rem,4vw,3rem)] font-bold leading-[1.0] tracking-[-0.03em]">{title}</h2>
        {subtitle && <p className="mx-auto mt-4 max-w-xl text-pretty text-[1rem] leading-relaxed text-white/80">{subtitle}</p>}
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to={primaryTo} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-[0.95rem] font-semibold text-teal-700 transition-colors hover:bg-paper-100">
            {primaryLabel}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          {secondaryTo && (
            <Link to={secondaryTo} className="inline-flex h-12 items-center justify-center rounded-xl bg-white/10 px-6 text-[0.95rem] font-semibold ring-1 ring-white/25 transition-colors hover:bg-white/15">
              {secondaryLabel}
            </Link>
          )}
          <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white/10 px-6 text-[0.95rem] font-semibold ring-1 ring-white/25 transition-colors hover:bg-white/15">
            <MessageCircle className="size-4" aria-hidden="true" />
            WhatsApp
          </a>
        </div>
      </Reveal>
    </section>
  );
}
