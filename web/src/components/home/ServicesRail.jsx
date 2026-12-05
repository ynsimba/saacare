"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "motion/react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "@/lib/router";
import DomainIcon from "../ui/DomainIcon";
import { domains } from "../../data/domains";
import { useIsReducedMotion, useMediaQuery } from "../../lib/motion";

/*
 * Les services, en galerie : défilement horizontal épinglé sur bureau (le défilement vertical
 * fait avancer la galerie), carrousel à glisser sur mobile. Chaque service : un aplat de couleur
 * de marque et son pictogramme.
 */

const PANELS = ["bg-teal-600 text-white", "bg-wax-700 text-white", "bg-gold-200 text-ink-900", "bg-teal-100 text-teal-700"];

/** Carte de service : aplat de couleur de marque et grand pictogramme du pôle. */
function Card({ d, i }) {
  const panel = PANELS[i % PANELS.length];
  const dark = !panel.includes("text-ink-900") && !panel.includes("text-teal-700");
  return (
    <Link
      to={`/solutions/${d.slug}`}
      className={`group relative flex h-[26rem] w-[78vw] max-w-[22rem] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-[1.75rem] p-6 sm:h-[30rem] lg:h-[34rem] lg:w-[26rem] lg:max-w-none ${panel}`}
    >
      <DomainIcon
        name={d.icon}
        strokeWidth={1.2}
        className={`absolute -right-8 -top-6 size-64 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-rotate-6 group-hover:scale-105 ${dark ? "text-white/15" : "text-current opacity-15"}`}
      />
      <span className="relative">
        {!d.available && (
          <span className={`mb-3 inline-block rounded-md px-2 py-0.5 text-[0.72rem] font-semibold ${dark ? "bg-white/15 text-white" : "bg-white/70 text-ink-900"}`}>{d.phase}</span>
        )}
        <span className="block font-display text-[2.1rem] font-bold leading-[0.95] tracking-[-0.03em]">{d.shortName || d.name}</span>
        <span className={`mt-2 block max-w-[18rem] text-[0.92rem] leading-snug ${dark ? "text-white/85" : "opacity-80"}`}>{d.tagline}</span>
        <span className="mt-5 inline-flex items-center gap-1.5 text-[0.88rem] font-semibold">
          Découvrir
          <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}

function Heading() {
  return (
    <div className="max-w-xl">
      <h2 className="text-balance font-display text-[clamp(2rem,4.4vw,3.4rem)] font-bold leading-[0.98] tracking-[-0.03em] text-teal-700">Sept services, un même niveau d’exigence.</h2>
      <p className="mt-3 text-[1rem] leading-relaxed text-ink-900/70">De la garde d’enfants au chauffeur privé, choisissez le service. Nous présentons un intervenant vérifié.</p>
    </div>
  );
}

export default function ServicesRail() {
  const reduced = useIsReducedMotion();
  const desktop = useMediaQuery("(min-width: 1024px)");
  const pinned = desktop && !reduced;
  const section = useRef(null);
  const track = useRef(null);
  const [distance, setDistance] = useState(0);
  const { scrollYProgress } = useScroll({ target: section, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0.05, 0.95], [0, -distance]);

  // Distance de défilement = largeur de la galerie moins la largeur visible.
  useLayoutEffect(() => {
    if (!pinned) return undefined;
    const measure = () => setDistance(Math.max(0, (track.current?.scrollWidth || 0) - window.innerWidth + 48));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [pinned]);

  if (!pinned) {
    return (
      <section ref={section} aria-label="Nos services" className="relative bg-paper-100 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-5">
          <Heading />
        </div>
        <div className="scrollbar-none mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-5 px-5 pb-2">
          {domains.map((d, i) => (
            <Card key={d.slug} d={d} i={i} />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section ref={section} aria-label="Nos services" className="relative bg-paper-100" style={{ height: `calc(100vh + ${distance}px)` }}>
      <div className="sticky top-0 flex h-dvh flex-col justify-center gap-10 overflow-hidden">
        <div className="mx-auto w-full max-w-6xl px-8">
          <Heading />
        </div>
        <motion.div ref={track} style={{ x }} className="flex gap-4 pl-[max(2rem,calc((100vw-72rem)/2+2rem))] pr-8 will-change-transform">
          {domains.map((d, i) => (
            <Card key={d.slug} d={d} i={i} />
          ))}
        </motion.div>
      </div>
    </section>
  );
}
