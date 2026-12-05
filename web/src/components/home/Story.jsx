"use client";

import { useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowUpRight, Building2, Check, Globe, HandCoins, MessageCircle, Phone, Quote } from "lucide-react";
import { Link } from "@/lib/router";
import ProcessIcon from "../ui/ProcessIcon";
import StatCounter from "../ui/StatCounter";
import { commitments, processSteps, testimonials } from "../../data/content";
import { PHONE_HREF, WHATSAPP_HREF } from "../../data/site";
import { useIsReducedMotion } from "../../lib/motion";

/* Titres de section : Bricolage, vert SaaCare, sans surtitre. */
function Title({ children, className = "", light = false }) {
  return (
    <h2 className={`text-balance font-display text-[clamp(2rem,4.4vw,3.4rem)] font-bold leading-[0.98] tracking-[-0.03em] ${light ? "text-white" : "text-teal-700"} ${className}`}>
      {children}
    </h2>
  );
}

/* ------------------------------------------------------------------ */
/* Comment ça marche : quatre étapes, la ligne se trace au défilement.   */
/* ------------------------------------------------------------------ */
export function HowSteps() {
  const ref = useRef(null);
  const reduced = useIsReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 75%", "end 55%"] });
  const line = useTransform(scrollYProgress, [0, 1], [0, 1]);
  return (
    <section ref={ref} aria-label="Comment ça marche" className="bg-white py-14 sm:py-28">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <Title>Une demande, un rappel, un intervenant.</Title>
          <Link to="/comment-ca-marche" className="shrink-0 text-[0.92rem] font-semibold text-teal-700 underline-offset-4 hover:underline">
            Le parcours en détail
          </Link>
        </div>

        <div className="relative mt-10 sm:mt-14">
          {/* Ligne de progression (bureau : horizontale, mobile : verticale). */}
          <div className="absolute left-[1.15rem] top-0 h-full w-0.5 bg-ink-900/10 lg:left-0 lg:top-[1.15rem] lg:h-0.5 lg:w-full" aria-hidden="true">
            <motion.div style={reduced ? undefined : { scaleY: line }} className="h-full w-full origin-top bg-gold-500 lg:hidden" />
            <motion.div style={reduced ? undefined : { scaleX: line }} className="hidden h-full w-full origin-left bg-gold-500 lg:block" />
          </div>
          <ol className="grid gap-7 sm:gap-10 lg:grid-cols-4 lg:gap-8">
            {processSteps.map((s, i) => (
              <li key={s.number} className="relative pl-14 lg:pl-0 lg:pt-14">
                <span className="absolute left-0 top-0 grid size-[2.3rem] place-items-center rounded-full bg-teal-600 text-[0.85rem] font-bold text-white ring-4 ring-white">{i + 1}</span>
                <ProcessIcon name={s.icon} className="size-6 text-gold-600" />
                <h3 className="mt-3 font-display text-[1.45rem] font-bold leading-tight tracking-[-0.02em] text-ink-900">{s.title}</h3>
                <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-900/70">{s.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Engagements chiffrés puis témoignages.                               */
/* ------------------------------------------------------------------ */
export function Proof() {
  return (
    <section aria-label="Nos engagements" className="bg-teal-600 py-14 text-white sm:py-28">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <Title light>Des engagements, pas des promesses.</Title>
        <div className="mt-12 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
          {commitments.map((c) => (
            <div key={c.label} className="border-t border-white/20 pt-5">
              <StatCounter value={c.value} suffix={c.suffix} decimals={c.decimals} label={c.label} />
            </div>
          ))}
        </div>

        <ul className="scrollbar-none -mx-5 mt-12 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-1 sm:mt-20 lg:mx-0 lg:grid lg:grid-cols-3 lg:gap-5 lg:overflow-visible lg:px-0">
          {testimonials.map((t, i) => (
            <li key={t.name} className={`flex w-[82vw] max-w-sm shrink-0 snap-start flex-col rounded-[1.5rem] p-6 lg:w-auto lg:max-w-none ${i === 1 ? "bg-white text-ink-900 lg:-translate-y-6" : "bg-white/[0.07] ring-1 ring-white/15"}`}>
              <Quote className={`size-7 ${i === 1 ? "text-gold-500" : "text-gold-200"}`} aria-hidden="true" />
              <blockquote className={`mt-4 flex-1 text-[1rem] leading-relaxed ${i === 1 ? "text-ink-900/85" : "text-white/90"}`}>{t.quote}</blockquote>
              <p className="mt-6 text-[0.9rem] font-semibold">
                {t.name}, {t.role}
                <span className={`block text-[0.8rem] font-normal ${i === 1 ? "text-ink-900/55" : "text-white/60"}`}>{t.domain}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Les autres publics : entreprises, futurs prestataires, diaspora.      */
/* ------------------------------------------------------------------ */
export function Audiences() {
  return (
    <section aria-label="Pour qui" className="bg-paper-100 py-14 sm:py-28">
      <div className="mx-auto grid max-w-6xl gap-4 px-5 lg:grid-cols-2 lg:px-8">
        <Link to="/entreprises" className="group relative flex min-h-[26rem] flex-col justify-end overflow-hidden rounded-[1.75rem] p-7 text-white sm:p-9">
          <img src="/hero-4.jpg" alt="" className="absolute inset-0 size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105" loading="lazy" />
          <span className="absolute inset-0 bg-gradient-to-t from-wax-800 via-wax-800/55 to-transparent" aria-hidden="true" />
          <span className="relative">
            <Building2 className="size-7 text-gold-200" aria-hidden="true" />
            <span className="mt-3 block font-display text-[clamp(1.7rem,3vw,2.4rem)] font-bold leading-[1.02] tracking-[-0.02em]">Entreprises, ONG et ambassades</span>
            <span className="mt-3 block max-w-md text-[0.95rem] text-white/85">Chauffeurs, livraisons et entretien mis à disposition. SaaCare est l’employeur déclaré : CNSS, INPP, ONEM et IPR gérés.</span>
            <span className="mt-5 inline-flex items-center gap-1.5 text-[0.92rem] font-semibold">
              L’offre entreprises <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </span>
        </Link>

        <div className="flex flex-col gap-4">
          <Link to="/devenir-prestataire" className="group flex flex-1 flex-col justify-between rounded-[1.75rem] bg-gold-200 p-7 text-ink-900 sm:p-9">
            <HandCoins className="size-7 text-gold-700" aria-hidden="true" />
            <span>
              <span className="mt-6 block font-display text-[clamp(1.7rem,3vw,2.4rem)] font-bold leading-[1.02] tracking-[-0.02em]">Un travail digne, sans payer un franc.</span>
              <span className="mt-3 block max-w-md text-[0.95rem] text-ink-900/75">Candidature, vérification, formation et missions : tout est gratuit pour les prestataires.</span>
              <span className="mt-5 inline-flex items-center gap-1.5 text-[0.92rem] font-semibold text-gold-800">
                Devenir prestataire <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </span>
          </Link>
          <Link to="/diaspora" className="group flex items-start gap-4 rounded-[1.75rem] border border-ink-900/[0.08] bg-white p-7 sm:p-8">
            <Globe className="mt-1 size-6 shrink-0 text-wax-700" aria-hidden="true" />
            <span>
              <span className="block font-display text-[1.35rem] font-bold leading-tight tracking-[-0.02em] text-ink-900">Vous vivez à l’étranger ?</span>
              <span className="mt-1.5 block text-[0.92rem] text-ink-900/70">Offrez à votre famille de Kinshasa un service fiable, avec un rapport de visite chaque mois.</span>
              <span className="mt-3 inline-flex items-center gap-1.5 text-[0.9rem] font-semibold text-wax-700">
                L’offre diaspora <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Appel final : le chevron du logo en grand, sur le vert SaaCare.       */
/* ------------------------------------------------------------------ */
export function FinalCta() {
  return (
    <section aria-label="Commencer" className="relative overflow-hidden bg-teal-700 py-24 text-white sm:py-32">
      <div className="relative mx-auto max-w-4xl px-5 text-center">
        <Title light className="mx-auto max-w-3xl">Dites-nous de quoi vous avez besoin, nous trouvons la bonne personne.</Title>
        <p className="mx-auto mt-4 max-w-xl text-[1.02rem] text-white/80">Recherche sans inscription. Un chargé de clientèle vous rappelle pour confirmer.</p>
        <div className="mx-auto mt-9 grid max-w-sm grid-cols-2 gap-3 sm:flex sm:max-w-none sm:items-center sm:justify-center">
          <Link to="/trouver-un-prestataire" className="col-span-2 inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-[0.95rem] font-semibold text-teal-700 transition-colors hover:bg-paper-100">
            <Check className="size-4" strokeWidth={3} aria-hidden="true" />
            Trouver un prestataire
          </Link>
          <a href={PHONE_HREF} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white/10 px-6 text-[0.95rem] font-semibold ring-1 ring-white/25 transition-colors hover:bg-white/15">
            <Phone className="size-4" aria-hidden="true" />
            Appeler
          </a>
          <a href={WHATSAPP_HREF} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-white/10 px-6 text-[0.95rem] font-semibold ring-1 ring-white/25 transition-colors hover:bg-white/15">
            <MessageCircle className="size-4" aria-hidden="true" />
            WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
