"use client";

import { Link } from "@/lib/router";
import { motion } from "motion/react";
import { ChevronRight } from "lucide-react";
import AnimatedText from "./AnimatedText";
import { EASE, useIsReducedMotion } from "../../lib/motion";
import { useDeclareNavTheme } from "../../lib/navTheme";
import { SurfaceContext } from "../../lib/surface";

/**
 * En-tête commun à toutes les pages internes : bandeau sombre, halos animés,
 * titre révélé mot par mot et fil d'Ariane. Il remonte sous la barre de
 * navigation fixe (-mt-20 / pt-20) pour que celle-ci se fonde dans le visuel.
 */
export default function PageHero({
  eyebrow,
  title,
  subtitle,
  breadcrumb = [],
  children,
  align = "left",
  tone = "navy",
  compact = false,
}) {
  const reduced = useIsReducedMotion();
  useDeclareNavTheme("light");

  const centered = align === "center";
  // Fond clair uni, grand titre vert, sans décor.
  // (eyebrow et tone restent acceptés pour compatibilité, sans étiquette affichée.)
  void eyebrow;
  void tone;

  return (
    <SurfaceContext.Provider value="light">
    <section className="relative isolate -mt-20 overflow-hidden bg-paper-100 pt-20 text-ink-900">

      <div
        className={`relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 ${
          compact ? "pb-6 pt-8 sm:pb-16 sm:pt-20" : "pb-14 pt-12 sm:pb-24 sm:pt-24"
        }`}
      >
        <div className={centered ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
          {breadcrumb.length > 0 && (
            <motion.nav
              aria-label="Fil d'Ariane"
              initial={reduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className={`mb-3 flex flex-wrap items-center gap-1 text-xs text-ink-900/50 sm:mb-6 ${
                centered ? "justify-center" : ""
              }`}
            >
              {breadcrumb.map((crumb, index) => (
                <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1">
                  {index > 0 && <ChevronRight className="size-3 opacity-50" aria-hidden="true" />}
                  {crumb.to ? (
                    <Link to={crumb.to} className="link-underline transition-colors hover:text-teal-700">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-medium text-ink-900/75">{crumb.label}</span>
                  )}
                </span>
              ))}
            </motion.nav>
          )}


          <h1
            className={`mt-3 text-balance font-display font-bold leading-[0.98] tracking-[-0.035em] text-teal-700 sm:mt-5 ${
              compact ? "text-[2rem] sm:text-5xl lg:text-[3.4rem]" : "text-[2.4rem] sm:text-6xl lg:text-[4.4rem]"
            }`}
          >
            <AnimatedText text={title} as="span" className="block" delay={0.12} />
          </h1>

          {subtitle && (
            <motion.p
              initial={reduced ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.35, ease: EASE }}
              className={`mt-3 text-pretty text-[0.95rem] leading-relaxed text-ink-900/65 sm:mt-6 sm:text-lg ${
                centered ? "mx-auto max-w-2xl" : "max-w-2xl"
              }`}
            >
              {subtitle}
            </motion.p>
          )}

          {children && (
            <motion.div
              initial={reduced ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: 0.5, ease: EASE }}
              className={`page-hero-actions mt-5 sm:mt-9 ${centered ? "flex flex-wrap justify-center gap-3" : ""}`}
            >
              {children}
            </motion.div>
          )}
        </div>
      </div>

    </section>
    </SurfaceContext.Provider>
  );
}
