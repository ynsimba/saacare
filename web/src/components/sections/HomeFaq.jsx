"use client";

import SectionHeading from "../ui/SectionHeading";
import AccordionItem from "../ui/Accordion";
import Button from "../ui/Button";
import Reveal from "../ui/Reveal";
import Section3D from "../ui/Section3D";
import { homeFaq } from "../../data/content";
import { useMediaQuery } from "../../lib/motion";

/** Six questions repliables (cahier des charges §2.2.1). */
export default function HomeFaq({ items = homeFaq, title = "Vos questions, nos réponses" }) {
  // Grand écran : la première réponse est dépliée ; sur mobile tout reste replié.
  const wide = useMediaQuery("(min-width: 1024px)");
  return (
    <Section3D variant="left" className="bg-paper-100">
      <section className="bg-paper-100 py-8 sm:py-20" aria-labelledby="home-faq-heading">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-4 px-4 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:px-8">
          <div>
            <SectionHeading eyebrow="Questions fréquentes" title={<span id="home-faq-heading">{title}</span>} subtitle="Les réponses les plus demandées. Pour le reste, notre équipe répond sous 24 heures ouvrées." />
            <Reveal variant="up" delay={0.2} className="mt-8 hidden lg:block">
              <Button to="/aide" variant="outline" withArrow>
                Centre d'aide
              </Button>
            </Reveal>
          </div>
          <Reveal variant="up" className="flex flex-col gap-1 rounded-3xl border border-ink-900/8 bg-white p-2 shadow-soft sm:p-3">
            {(wide ? items : items.slice(0, 4)).map((item, index) => (
              <AccordionItem
                key={index === 0 ? `${item.q}-${wide}` : item.q}
                question={item.q}
                answer={item.a}
                defaultOpen={index === 0 && wide}
              />
            ))}
          </Reveal>
          <Button to="/aide" variant="outline" size="sm" withArrow className="w-full lg:hidden">
            Toutes les questions
          </Button>
        </div>
      </section>
    </Section3D>
  );
}
