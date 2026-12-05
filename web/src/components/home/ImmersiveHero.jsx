"use client";

import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll, useTransform } from "motion/react";
import { MapPin, Search, Sparkles } from "lucide-react";
import { Link, useNavigate } from "@/lib/router";
import { domains } from "../../data/domains";
import { COMMUNES } from "../../data/providerForm";
import { EASE, useIsReducedMotion } from "../../lib/motion";
import { useDeclareNavTheme } from "../../lib/navTheme";

/*
 * Hero immersif : la photo occupe tout l'écran dès l'arrivée. Au défilement (section épinglée),
 * quatre scènes réelles d'intervention s'enchaînent en fondu avec un lent zoom, puis la promesse
 * de vérification prend le relais avant le récit du protocole. Seuls opacity et transform sont animés.
 */

const SCENES = [
  { src: "/hero-2.jpg", label: "Ménage et entretien", to: "/solutions/home", alt: "Une aide-ménagère SaaCare entretient un salon à Kinshasa", pos: "74% 30%" },
  { src: "/hero.jpg", label: "Cours à domicile", to: "/solutions/tutora", alt: "Une répétitrice aide un élève à faire ses devoirs", pos: "72% 35%" },
  { src: "/hero-3.jpg", label: "Plomberie", to: "/solutions/home", alt: "Un plombier SaaCare répare un évier", pos: "66% 40%" },
  { src: "/hero-4.jpg", label: "Électricité", to: "/solutions/home", alt: "Un électricien SaaCare remplace une prise devant le client", pos: "68% 35%" },
];
const N = SCENES.length;
const SCENES_END = 0.78; // au-delà : la promesse de vérification

function SearchBar() {
  const navigate = useNavigate();
  const [domain, setDomain] = useState("");
  const [commune, setCommune] = useState("");
  const submit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (domain) params.set("domaine", domain);
    if (commune) params.set("commune", commune);
    navigate(`/trouver-un-prestataire${params.toString() ? `?${params}` : ""}`);
  };
  const field = "h-12 w-full min-w-0 appearance-none rounded-xl bg-transparent pl-10 pr-3 text-[0.92rem] font-medium text-ink-900 outline-none";
  return (
    <form
      onSubmit={submit}
      role="search"
      aria-label="Trouver un prestataire"
      className="mt-7 flex w-full max-w-2xl flex-col gap-1.5 rounded-2xl bg-white p-1.5 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.6)] sm:flex-row sm:items-center"
    >
      <label className="relative flex-1">
        <span className="sr-only">Service</span>
        <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-teal-600" aria-hidden="true" />
        <select value={domain} onChange={(e) => setDomain(e.target.value)} className={field}>
          <option value="">Tous les services</option>
          {domains.map((d) => (
            <option key={d.slug} value={d.slug}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      <span className="hidden h-7 w-px bg-ink-900/10 sm:block" aria-hidden="true" />
      <label className="relative flex-1">
        <span className="sr-only">Commune</span>
        <MapPin className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-teal-600" aria-hidden="true" />
        <select value={commune} onChange={(e) => setCommune(e.target.value)} className={field}>
          <option value="">Toutes les communes</option>
          {COMMUNES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-gold-500 px-6 text-[0.92rem] font-semibold text-white transition-colors hover:bg-gold-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <Search className="size-4" aria-hidden="true" />
        Trouver
      </button>
    </form>
  );
}

function Intro({ style, animate = true }) {
  const enter = (delay) =>
    animate ? { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.9, delay, ease: EASE } } : {};
  return (
    <motion.div style={style} className="max-w-3xl">
      <motion.h1 {...enter(0.1)} className="text-balance font-display text-[clamp(2.5rem,5.6vw,4.6rem)] font-bold leading-[0.93] tracking-[-0.035em] text-white">
        Des mains de confiance, chez vous à Kinshasa.
      </motion.h1>
      <motion.p {...enter(0.25)} className="mt-5 max-w-xl text-pretty text-[1rem] leading-relaxed text-white/85 sm:text-[1.1rem]">
        Nounous, aides-ménagères, chauffeurs, répétiteurs et artisans, vérifiés en sept contrôles avant d’entrer chez vous.
      </motion.p>
      <motion.div {...enter(0.4)}>
        <SearchBar />
      </motion.div>
    </motion.div>
  );
}

/** Une scène : fondu d'entrée/sortie et zoom lent, pilotés par l'avancement du défilement. */
function Scene({ scene, i, progress }) {
  const span = SCENES_END / N;
  const start = i * span;
  const end = start + span;
  const opacity = useTransform(progress, i === 0 ? [0, end - 0.03, end + 0.03] : [start - 0.03, start + 0.03, end - 0.03, end + 0.03], i === 0 ? [1, 1, 0] : i === N - 1 ? [0, 1, 1, 1] : [0, 1, 1, 0]);
  const scale = useTransform(progress, [Math.max(0, start - 0.03), end + 0.03], [1.14, 1]);
  return (
    <motion.div style={{ opacity }} className="absolute inset-0">
      <motion.img src={scene.src} alt={i === 0 ? scene.alt : ""} style={{ scale, objectPosition: scene.pos }} className="absolute inset-0 size-full object-cover will-change-transform" fetchPriority={i === 0 ? "high" : "auto"} />
    </motion.div>
  );
}

export default function ImmersiveHero() {
  const ref = useRef(null);
  const reduced = useIsReducedMotion();
  useDeclareNavTheme("dark");
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, "change", (p) => setActive(Math.min(N - 1, Math.floor((p / SCENES_END) * N))));

  const introOpacity = useTransform(scrollYProgress, [SCENES_END - 0.08, SCENES_END], [1, 0]);
  const introY = useTransform(scrollYProgress, [SCENES_END - 0.08, SCENES_END], [0, -60]);
  const promiseOpacity = useTransform(scrollYProgress, [SCENES_END, SCENES_END + 0.08], [0, 1]);
  const promiseY = useTransform(scrollYProgress, [SCENES_END, SCENES_END + 0.1], [50, 0]);
  const veil = useTransform(scrollYProgress, [SCENES_END - 0.05, SCENES_END + 0.08], [0, 0.45]);

  // Sans animation : la première scène, fixe, avec le titre et la recherche.
  if (reduced) {
    return (
      <section ref={ref} aria-label="SaaCare" className="relative -mt-[calc(4rem+env(safe-area-inset-top))] flex min-h-dvh items-end overflow-hidden bg-teal-800 sm:-mt-20">
        <img src={SCENES[0].src} alt={SCENES[0].alt} className="absolute inset-0 size-full object-cover" style={{ objectPosition: SCENES[0].pos }} />
        <div className="absolute inset-0 bg-gradient-to-t from-teal-800 via-teal-800/55 to-teal-800/10" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-6xl px-5 pb-16 pt-40 lg:px-8">
          <Intro animate={false} />
        </div>
      </section>
    );
  }

  return (
    <section ref={ref} aria-label="SaaCare" className="relative -mt-[calc(4rem+env(safe-area-inset-top))] h-[220vh] bg-teal-800 sm:-mt-20 lg:h-[320vh]">
      <div className="sticky top-0 h-dvh overflow-hidden">
        {/* Scènes réelles, en fondu et zoom lent. */}
        {SCENES.map((s, i) => (
          <Scene key={s.src} scene={s} i={i} progress={scrollYProgress} />
        ))}

        {/* Lisibilité du texte (bas et gauche) ; le voile se densifie pour la promesse. */}
        <div className="absolute inset-0 bg-gradient-to-t from-teal-800/95 via-teal-800/35 to-teal-800/45 lg:bg-gradient-to-r lg:from-teal-800/90 lg:via-teal-800/35 lg:to-transparent" aria-hidden="true" />
        <motion.div style={{ opacity: veil }} className="absolute inset-0 bg-teal-800" aria-hidden="true" />

        <div className="relative mx-auto flex h-full w-full max-w-6xl flex-col justify-end px-5 pb-[calc(7.5rem+env(safe-area-inset-bottom))] lg:px-8 lg:pb-28">
          <Intro style={{ opacity: introOpacity, y: introY }} />

          {/* Promesse : prend le relais après la dernière scène. */}
          <motion.div style={{ opacity: promiseOpacity, y: promiseY }} className="pointer-events-none absolute inset-x-5 bottom-[calc(7.5rem+env(safe-area-inset-bottom))] lg:inset-x-8 lg:bottom-28">
            <p className="max-w-3xl text-balance font-display text-[clamp(2rem,5vw,4rem)] font-semibold leading-[1.0] tracking-[-0.03em] text-white">
              Avant d’entrer chez vous, chaque intervenant a passé sept contrôles.
            </p>
            <p className="mt-4 text-[1rem] text-white/80">Identité, domicile, antécédents, garants, références, compétence et aptitude médicale.</p>
          </motion.div>
        </div>

        {/* Métier affiché : repère et accès direct (bureau). */}
        <motion.nav style={{ opacity: introOpacity }} aria-label="Métiers présentés" className="absolute bottom-28 right-8 hidden w-56 lg:block">
          <ul className="flex flex-col gap-1.5">
            {SCENES.map((s, i) => (
              <li key={s.label}>
                <Link to={s.to} className="group flex items-center gap-3 py-1 text-[0.9rem] font-semibold text-white">
                  <span className="relative h-0.5 w-10 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
                    <span className={`absolute inset-y-0 left-0 bg-gold-500 transition-[width,opacity] duration-500 ${i === active ? "w-full" : i < active ? "w-full opacity-40" : "w-0"}`} />
                  </span>
                  <span className={`transition-opacity duration-300 ${i === active ? "opacity-100" : "opacity-50 group-hover:opacity-80"}`}>{s.label}</span>
                </Link>
              </li>
            ))}
          </ul>
        </motion.nav>
      </div>
    </section>
  );
}
