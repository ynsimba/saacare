"use client";

import { motion } from "motion/react";
import { EASE, useIsReducedMotion, viewportOnce } from "../../lib/motion";

export function Eyebrow({ children, tone = "text-teal-700", className = "" }) {
  // Repère de section en texte simple (casse normale), dans la teinte d'accent.
  return <span className={`block w-fit text-[0.92rem] font-semibold ${tone} ${className}`}>{children}</span>;
}

export default function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "left",
  tone = "text-teal-700",
  titleClassName = "",
  invert = false,
  as: Component = motion.h2,
}) {
  const reduced = useIsReducedMotion();
  const alignClasses = align === "center" ? "items-center text-center mx-auto" : "items-start text-left";

  const container = {
    hidden: {},
    show: { transition: { staggerChildren: 0.1, delayChildren: 0.05 } },
  };
  const item = {
    hidden: { opacity: 0, y: 22, filter: "blur(8px)" },
    show: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.75, ease: EASE }, transitionEnd: { filter: "none" } },
  };

  return (
    <motion.div
      variants={reduced ? undefined : container}
      initial={reduced ? false : "hidden"}
      whileInView={reduced ? undefined : "show"}
      viewport={viewportOnce}
      className={`flex max-w-2xl flex-col gap-2.5 sm:gap-4 ${alignClasses}`}
    >
      {eyebrow && (
        <motion.span variants={reduced ? undefined : item}>
          <Eyebrow tone={tone}>{eyebrow}</Eyebrow>
        </motion.span>
      )}
      <Component
        variants={reduced ? undefined : item}
        className={`text-balance font-display text-[1.8rem] font-bold leading-[1.02] tracking-[-0.03em] sm:text-[2.6rem] ${
          invert ? "text-paper-50" : "text-teal-700"
        } ${titleClassName}`}
      >
        {title}
      </Component>
      {subtitle && (
        <motion.p
          variants={reduced ? undefined : item}
          className={`text-pretty text-[0.95rem] leading-relaxed sm:text-lg ${
            invert ? "text-paper-100/70" : "text-ink-900/65"
          }`}
        >
          {subtitle}
        </motion.p>
      )}
    </motion.div>
  );
}
