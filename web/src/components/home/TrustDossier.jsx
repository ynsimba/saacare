"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { BadgeCheck, Check } from "lucide-react";
import { Link } from "@/lib/router";
import ProcessIcon from "../ui/ProcessIcon";
import { saatrustSteps } from "../../data/content";
import { EASE, useIsReducedMotion, useMediaQuery } from "../../lib/motion";

/*
 * Le protocole SaaTrust, en version courte. Bureau : section épinglée sur environ un écran et demi ;
 * le défilement fait avancer les sept contrôles (la fiche se coche, un seul contrôle détaillé à la fois,
 * puis le sceau). Mobile et « réduire les animations » : grille compacte, sans épinglage.
 * La numérotation est justifiée : c'est une séquence réelle.
 */

const N = saatrustSteps.length;

function Dossier({ active, done }) {
  const reduced = useIsReducedMotion();
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-ink-900/[0.06] bg-white/80 p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <img src="/hero.jpg" alt="" className="size-16 shrink-0 rounded-2xl object-cover object-[58%_22%]" />
        <div className="min-w-0">
          <p className="text-[0.78rem] font-medium text-ink-900/55">Exemple de dossier</p>
          <p className="font-display text-[1.3rem] font-semibold leading-tight tracking-[-0.02em] text-teal-700">Candidate répétitrice</p>
          <p className="text-[0.82rem] text-ink-900/60">Lingwala, Kinshasa</p>
        </div>
      </div>

      {/* Progression : une case par contrôle. */}
      <div className="mt-5 grid grid-cols-7 gap-1.5" aria-hidden="true">
        {saatrustSteps.map((s, i) => (
          <span key={s.number} className={`h-1 rounded-full transition-colors duration-500 ${i <= active ? (i < active || done ? "bg-teal-500/55" : "bg-gold-500/60") : "bg-ink-900/[0.07]"}`} />
        ))}
      </div>

      <ol className="mt-5 flex flex-col gap-0.5">
        {saatrustSteps.map((s, i) => {
          const ok = i < active || (done && i === active);
          const current = i === active && !done;
          return (
            <li key={s.number} className={`flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors duration-300 ${current ? "bg-gold-100/60" : ""}`}>
              <span
                className={`grid size-7 shrink-0 place-items-center rounded-full transition-colors duration-300 ${
                  ok ? "bg-teal-50 text-teal-600" : current ? "bg-white text-gold-600 ring-1 ring-gold-500/30" : "bg-paper-100 text-ink-900/30"
                }`}
              >
                {ok ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden="true" /> : <ProcessIcon name={s.icon} className="size-3.5" />}
              </span>
              <span className={`flex-1 text-[0.9rem] ${ok ? "font-medium text-ink-900/80" : current ? "font-semibold text-ink-900" : "text-ink-900/40"}`}>{s.title}</span>
              <span className="text-[0.72rem] tabular-nums text-ink-900/25">{s.number}</span>
            </li>
          );
        })}
      </ol>

      {/* Sceau imprimé une fois le septième contrôle validé. */}
      <AnimatePresence>
        {done && (
          <motion.div
            initial={reduced ? false : { opacity: 0, scale: 1.8, rotate: -24 }}
            animate={{ opacity: 1, scale: 1, rotate: -12 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: EASE }}
            className="pointer-events-none absolute bottom-6 right-5 grid size-28 place-items-center rounded-full border-2 border-teal-500/50 bg-white text-center text-teal-600"
            aria-hidden="true"
          >
            <span>
              <BadgeCheck className="mx-auto size-7" />
              <span className="mt-0.5 block font-display text-[0.8rem] font-bold leading-tight">Vérifié<br />SaaCare</span>
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Heading() {
  return (
    <div className="max-w-2xl">
      <h2 id="saatrust-title" className="text-balance font-display text-[clamp(2rem,4.4vw,3.4rem)] font-bold leading-[0.98] tracking-[-0.03em] text-teal-700">
        Sept contrôles avant la première mission.
      </h2>
      <p className="mt-3 max-w-xl text-[1rem] leading-relaxed text-ink-900/70">
        Le protocole SaaTrust s’applique à chaque candidat, quel que soit le métier. Environ un sur sept est admis au registre.
      </p>
    </div>
  );
}

function ProtocolLink() {
  return (
    <Link to="/saatrust" className="inline-flex w-fit items-center gap-2 rounded-xl bg-teal-600 px-5 py-3 text-[0.92rem] font-semibold text-white transition-colors hover:bg-teal-700">
      Lire le protocole complet
    </Link>
  );
}

/** Détail du contrôle en cours (bureau) ; remplacé en fondu quand on avance. */
function StepDetail({ step, index, done }) {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={done ? "done" : step.number}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -16 }}
        transition={{ duration: 0.35, ease: EASE }}
      >
        {done ? (
          <>
            <p className="max-w-lg font-display text-[clamp(1.8rem,3vw,2.4rem)] font-bold leading-[1.05] tracking-[-0.03em] text-teal-700">
              Dossier complet : le candidat entre au registre et peut recevoir ses premières missions.
            </p>
            <div className="mt-6">
              <ProtocolLink />
            </div>
          </>
        ) : (
          <>
            <p className="text-[0.85rem] font-semibold tabular-nums text-gold-700">
              Contrôle {index + 1} sur {N}
            </p>
            <h3 className="mt-2 font-display text-[clamp(2.2rem,4vw,3.2rem)] font-bold leading-none tracking-[-0.03em] text-teal-700">{step.title}</h3>
            <p className="mt-4 max-w-lg text-[1.05rem] leading-relaxed text-ink-900/80">{step.control}</p>
            <dl className="mt-6 grid max-w-lg gap-3 text-[0.88rem] sm:grid-cols-2">
              <div className="rounded-xl bg-white p-3.5 ring-1 ring-ink-900/[0.06]">
                <dt className="font-semibold text-teal-700">Preuve conservée</dt>
                <dd className="mt-1 text-ink-900/70">{step.proof}</dd>
              </div>
              <div className="rounded-xl bg-white p-3.5 ring-1 ring-ink-900/[0.06]">
                <dt className="font-semibold text-gold-700">Motif de refus</dt>
                <dd className="mt-1 text-ink-900/70">{step.refusal}</dd>
              </div>
            </dl>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}

/** Version compacte (mobile, animations réduites) : les sept contrôles en grille, sans épinglage. */
function Compact() {
  return (
    <>
      <div className="mx-auto max-w-6xl px-5 py-16 sm:py-20 lg:px-8">
        <Heading />
        <ol className="mt-7 grid grid-cols-2 gap-2 sm:gap-2.5">
          {saatrustSteps.map((s, i) => (
            <li key={s.number} className="flex items-center gap-2.5 rounded-xl bg-white p-3 ring-1 ring-ink-900/[0.06] sm:items-start sm:gap-3 sm:p-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-teal-50 text-teal-600" aria-hidden="true">
                <ProcessIcon name={s.icon} className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[0.88rem] font-bold leading-tight text-ink-900 sm:text-[0.95rem]">
                  {i + 1}. {s.title}
                </span>
                <span className="mt-0.5 line-clamp-2 hidden text-[0.86rem] leading-snug text-ink-900/70 sm:block">{s.control}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6">
          <ProtocolLink />
        </div>
      </div>
    </>
  );
}

export default function TrustDossier() {
  const reduced = useIsReducedMotion();
  const desktop = useMediaQuery("(min-width: 1024px)");
  const ref = useRef(null);
  const [active, setActive] = useState(0);
  const [done, setDone] = useState(false);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });

  // 7 contrôles + l'état final se partagent la course de la section épinglée.
  useMotionValueEvent(scrollYProgress, "change", (p) => {
    const slot = Math.min(N, Math.floor(p * (N + 1)));
    setDone(slot >= N);
    setActive(Math.min(N - 1, slot));
  });

  const pinned = desktop && !reduced;

  // Une seule section, toujours la même : le suivi du défilement reste attaché au bon élément
  // quand on passe de la version compacte à la version épinglée (après mesure de l'écran).
  return (
    <section ref={ref} aria-labelledby="saatrust-title" className={pinned ? "relative h-[230vh] bg-paper-100" : "relative bg-paper-100"}>
      {pinned ? (
        <div className="sticky top-0 flex h-dvh items-center overflow-hidden">
          <div className="mx-auto w-full max-w-6xl px-8">
            <Heading />
            <div className="mt-10 grid grid-cols-[minmax(0,24rem)_minmax(0,1fr)] items-center gap-16">
              <Dossier active={active} done={done} />
              <div className="min-h-[20rem] border-l border-ink-900/10 pl-10">
                <StepDetail step={saatrustSteps[active]} index={active} done={done} />
              </div>
            </div>
          </div>
        </div>
      ) : (
        <Compact />
      )}
    </section>
  );
}
