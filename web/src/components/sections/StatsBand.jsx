"use client";

import StatCounter from "../ui/StatCounter";
import { Eyebrow } from "../ui/SectionHeading";
import Section3D from "../ui/Section3D";
import { commitments } from "../../data/content";

/**
 * Bandeau d'engagements chiffrés. Les compteurs d'activité réels (agents vérifiés,
 * missions, note moyenne, communes couvertes) le remplaceront dès qu'ils seront
 * servis par GET /api/stats/public.
 */
export default function StatsBand({ items = commitments, title = "Nos engagements, en chiffres" }) {
  return (
    <Section3D variant="up" className="bg-paper-100">
      {/* Panneau flottant (même langage que la navigation et le cadre photo du hero) */}
      <section className="bg-paper-100 px-4 pb-6 sm:px-6 sm:pb-10 lg:px-8">
        <div className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-[1.75rem] bg-teal-700 px-6 py-8 sm:px-12 sm:py-14">
        <div className="pattern-rays pointer-events-none absolute -right-16 -top-10 -z-10 h-64 w-96 opacity-[0.07]" aria-hidden="true" />
        <div className="relative">
          <Eyebrow tone="text-gold-200">{title}</Eyebrow>
          <div className="mt-5 grid grid-cols-2 items-stretch gap-x-5 gap-y-4 sm:mt-10 sm:gap-x-8 sm:gap-y-12 lg:grid-cols-4 lg:gap-x-8">
            {items.map((stat) => (
              <StatCounter key={stat.label} value={stat.value} suffix={stat.suffix} decimals={stat.decimals} label={stat.label} />
            ))}
          </div>
        </div>
        </div>
      </section>
    </Section3D>
  );
}
