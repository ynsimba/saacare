"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell, Check, ChevronDown, ChevronLeft, ChevronRight, Inbox, Loader2, LogOut, Search, Star, UserRound, X } from "lucide-react";
import { tap } from "@/lib/native";
import { COUNTRIES, FREQUENT_COUNTRIES, countryByIso, fold, splitInternational } from "@/lib/dialCodes";

/*
 * Onde au toucher sur tous les CTA (.cta, .btn-primary) : un seul écouteur délégué
 * pour toute l'app, qui pose un cercle à l'endroit touché puis le retire.
 */
if (typeof window !== "undefined" && !window.__saacareRipple) {
  window.__saacareRipple = true;
  document.addEventListener(
    "pointerdown",
    (e) => {
      const el = e.target instanceof Element ? e.target.closest(".cta, .btn-primary") : null;
      if (!el || el.disabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const rect = el.getBoundingClientRect();
      const size = Math.hypot(rect.width, rect.height) * 2;
      const dot = document.createElement("span");
      dot.className = "cta-ripple";
      dot.setAttribute("aria-hidden", "true");
      dot.style.width = dot.style.height = `${size}px`;
      dot.style.left = `${e.clientX - rect.left - size / 2}px`;
      dot.style.top = `${e.clientY - rect.top - size / 2}px`;
      el.appendChild(dot);
      dot.addEventListener("animationend", () => dot.remove(), { once: true });
    },
    { passive: true },
  );
}
import { useSession } from "@/lib/session";

/* ------------------------------------------------------------------ */
/* En-tête en dégradé (maquette) : menu « ••• », avatar, salutation.   */
/* ------------------------------------------------------------------ */

/** Menu « ••• » : raccourcis Alertes / Profil / Déconnexion dans une feuille. */
export function MenuDots({ className = "" }) {
  const [open, setOpen] = useState(false);
  const { signOut } = useSession();
  const router = useRouter();
  const go = (href) => {
    setOpen(false);
    router.push(href);
  };
  const items = [
    { label: "Alertes", icon: Bell, onClick: () => go("/notifications/") },
    { label: "Mon profil", icon: UserRound, onClick: () => go("/profil/") },
    { label: "Se déconnecter", icon: LogOut, onClick: () => { setOpen(false); signOut(); }, danger: true },
  ];
  return (
    <>
      <button
        type="button"
        onClick={() => {
          tap();
          setOpen(true);
        }}
        className={`pressable -ml-2 flex h-10 items-center gap-1.5 px-2 ${className}`}
        aria-label="Menu"
      >
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-[0.45rem] rounded-full bg-current" aria-hidden="true" />
        ))}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Menu">
        <ul className="flex flex-col gap-2">
          {items.map(({ label, icon: Icon, onClick, danger }) => (
            <li key={label}>
              <button
                type="button"
                onClick={() => {
                  tap();
                  onClick();
                }}
                className={`pressable flex w-full items-center gap-3.5 rounded-2xl bg-white px-4 py-3.5 text-left font-semibold shadow-card ${danger ? "text-coral-800" : "text-ink-900"}`}
              >
                <Dot icon={Icon} tone={danger ? "bg-coral-100 text-coral-800" : "bg-brand-700 text-white"} />
                {label}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

/** Avatar : pastille blanche, pictogramme vert (maquette). */
export function Avatar({ href = "/profil/" }) {
  return (
    <Link
      href={href}
      onClick={() => tap()}
      className="pressable grid size-12 shrink-0 place-items-center rounded-full bg-white text-brand-700 shadow-lg"
      aria-label="Mon profil"
    >
      <UserRound className="size-6" strokeWidth={2.4} aria-hidden="true" />
    </Link>
  );
}

/** Pastille ronde avec pictogramme blanc (vert feuille ou vert SaaCare). */
export function Dot({ icon: Icon, tone = "bg-leaf-500 text-white", size = "size-10", anim = "" }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-full ${size} ${tone}`} aria-hidden="true">
      <Icon className={`size-[45%] ${anim}`} strokeWidth={2.4} />
    </span>
  );
}

function BackButton({ back, className = "", boxed = false }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        tap();
        if (window.history.length > 1) router.back();
        else router.replace(back);
      }}
      className={`pressable -ml-2 grid size-10 place-items-center ${className}`}
      aria-label="Retour"
    >
      <ChevronLeft className={boxed ? "size-5" : "size-8"} strokeWidth={boxed ? 2.2 : 1.6} aria-hidden="true" />
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* Mouvement lié au défilement                                          */
/* ------------------------------------------------------------------ */

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Position de défilement verticale, limitée à une image par rafraîchissement. */
export function useScrollY() {
  const [y, setY] = useState(0);
  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      setY(window.scrollY);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);
  return y;
}

/**
 * Révèle son contenu quand il entre à l'écran (une seule fois).
 * Ajoute la classe `is-in`, que les enfants peuvent aussi utiliser (barre de progression…).
 */
export function Reveal({ as: Tag = "div", delay = 0, className = "", style, children, ...props }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (prefersReducedMotion() || typeof IntersectionObserver === "undefined") {
      setShown(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${shown ? "is-in" : ""} ${className}`} style={{ ...style, "--reveal-delay": `${delay}ms` }} {...props}>
      {children}
    </Tag>
  );
}

/** Barre compacte en verre qui apparaît quand l'en-tête est sorti de l'écran. */
function CompactBar({ title, show }) {
  return (
    <div
      className={`pt-safe fixed inset-x-0 top-0 z-40 border-b border-ink-900/[0.05] bg-white/75 px-5 pb-2.5 backdrop-blur-xl transition-[transform,opacity] duration-300 lg:hidden ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0"
      }`}
      aria-hidden={!show}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="truncate text-[1.05rem] font-bold text-brand-900">{title}</p>
        <Link
          href="/profil/"
          tabIndex={show ? 0 : -1}
          onClick={() => tap()}
          className="pressable hero-bg grid size-9 shrink-0 place-items-center rounded-full text-white"
          aria-label="Mon profil"
        >
          <UserRound className="size-[1.1rem]" strokeWidth={2.4} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

/**
 * En-tête principal : « ••• » à gauche, avatar à droite, petite salutation (`eyebrow`)
 * puis grand titre. Avec `children`, une carte blanche chevauche le bas de l'en-tête.
 * Au défilement, le titre s'efface en parallaxe et une barre compacte prend le relais.
 */
export function Hero({ title, eyebrow, subtitle, user, back, children, wide = true }) {
  const pathname = usePathname();
  const y = useScrollY();
  const calm = prefersReducedMotion();
  const fade = calm ? 1 : Math.max(0, 1 - y / 170);
  const initialsOf = (name = "") =>
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("") || "S";
  return (
    <>
      {user && <CompactBar title={eyebrow || title} show={y > 150} />}
      {/* En-tête de page sobre sur fond clair (thème application web), sur mobile comme sur bureau. */}
      <header
        className={`pt-safe relative px-5 pb-2 text-ink-900 lg:mx-auto ${wide ? "lg:max-w-none xl:px-10" : "lg:max-w-6xl"} lg:px-8 lg:pt-8`}
      >
        <div className="relative flex h-12 items-center justify-between gap-3 pt-2 lg:hidden">
          {back ? (
            <BackButton back={back} boxed className="!ml-0 size-10 rounded-xl border border-ink-900/[0.08] bg-white text-ink-900" />
          ) : (
            <span className="flex items-center gap-2">
              <img src="/logo-mark.png" alt="" width={364} height={257} className="h-6 w-auto" />
              <span className="text-[1.1rem] font-extrabold tracking-tight text-brand-800">SaaCare</span>
            </span>
          )}
          {user && (
            <div className="flex items-center gap-2">
              {!pathname?.startsWith("/notifications") && (
                <Link
                  href="/notifications/"
                  onClick={() => tap()}
                  className="pressable grid size-10 place-items-center rounded-xl border border-ink-900/[0.08] bg-white text-ink-600"
                  aria-label="Alertes"
                >
                  <Bell className="size-[1.1rem]" strokeWidth={2.2} aria-hidden="true" />
                </Link>
              )}
              <Link
                href="/profil/"
                onClick={() => tap()}
                className="pressable hero-shell grid size-10 place-items-center overflow-hidden rounded-xl text-[0.8rem] font-bold text-white"
                aria-label="Mon profil"
              >
                {user.providerProfile?.photo ? <img src={user.providerProfile.photo} alt="" className="size-10 object-cover" /> : initialsOf(user.fullName)}
              </Link>
            </div>
          )}
        </div>
        <div
          className="relative mt-5 min-w-0 will-change-transform lg:mt-0 lg:!transform-none lg:!opacity-100"
          style={calm ? undefined : { transform: `translate3d(0, ${Math.min(y, 220) * 0.25}px, 0)`, opacity: fade }}
        >
          <div className="hero-text lg:flex lg:items-end lg:justify-between lg:gap-6">
            <div className="min-w-0">
              {eyebrow && <p className="text-[0.85rem] font-semibold text-brand-700">{eyebrow}</p>}
              {title && <h1 className="mt-0.5 text-balance text-[1.7rem] font-bold leading-[1.15] tracking-tight text-brand-900 lg:text-[1.9rem]">{title}</h1>}
              {subtitle && <p className="mt-1 max-w-2xl text-[0.9rem] leading-snug text-ink-600">{subtitle}</p>}
            </div>
            {user && (
              <div className="hidden shrink-0 items-center gap-2 lg:flex">
                {!pathname?.startsWith("/notifications") && (
                  <Link href="/notifications/" className="grid size-10 place-items-center rounded-xl border border-ink-900/[0.08] bg-white text-ink-600 transition-colors hover:text-brand-700" aria-label="Alertes" title="Alertes">
                    <Bell className="size-[1.1rem]" strokeWidth={2.2} aria-hidden="true" />
                  </Link>
                )}
                <Link href="/profil/" className="flex h-10 items-center gap-2 rounded-xl border border-ink-900/[0.08] bg-white pl-1.5 pr-3 text-[0.85rem] font-semibold text-ink-900 transition-colors hover:border-brand-600/40" title="Mon profil">
                  <span className="hero-shell grid size-7 place-items-center rounded-lg text-[0.72rem] font-bold text-white">{initialsOf(user.fullName)}</span>
                  {String(user.fullName || "").split(/\s+/)[0]}
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>
      {children && (
        <div className={`relative z-10 mt-4 px-5 lg:mx-auto lg:mt-5 ${wide ? "lg:max-w-none xl:px-10" : "lg:max-w-6xl"} lg:px-8`}>
          <div className="card-pop rounded-2xl border border-ink-900/[0.06] bg-white p-5 lg:p-6">{children}</div>
        </div>
      )}
    </>
  );
}

/** Nombre qui défile de 0 à sa valeur (désactivé si « réduire les animations »). */
export function CountUp({ value, duration = 900 }) {
  const [shown, setShown] = useState(typeof value === "number" ? 0 : value);
  const from = useRef(0);
  useEffect(() => {
    if (typeof value !== "number") {
      setShown(value);
      return undefined;
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return undefined;
    }
    const start = performance.now();
    const origin = from.current;
    let raf;
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(Math.round(origin + (value - origin) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
      else from.current = value;
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{shown}</>;
}

/** Indicateur de la carte flottante : pastille ronde, libellé en capitales, valeur. */
/** Sépare un montant formaté de son unité (« 45 000 CDF » → « 45 000 » + « CDF », « 82 % », « 4,6 / 5 »). */
function splitUnit(value) {
  if (typeof value !== "string") return [value, ""];
  const m = /^([-+]?[\d\s  .,]*\d)\s*(.*)$/.exec(value.trim());
  return m ? [m[1], m[2]] : [value, ""];
}

/**
 * Tuile KPI : libellé et pictogramme, grand chiffre (unité en retrait), ligne de contexte.
 * tone : "default" (blanc), "alert" (seuil atteint : orange discret), "primary" (vert profond, indicateur phare).
 * Pas de liseré ni d'étiquette : la couleur n'apparaît que quand elle porte une information.
 */
export function KpiTile({ icon: Icon, label, value, unit, hint, hintTone = "muted", tone = "default", href, onClick, selected, size = "md", count = false }) {
  const [num, autoUnit] = splitUnit(value);
  const u = unit ?? autoUnit;
  const primary = tone === "primary";
  const alert = tone === "alert";
  const glass = tone === "glass"; // sur un panneau vert foncé
  const dark = primary || glass;
  const box = selected
    ? "border-brand-700 bg-leaf-50 ring-2 ring-brand-700/15"
    : primary
      ? "hero-shell border-transparent text-white"
      : glass
        ? "border-white/10 bg-white/[0.07] text-white"
        : alert
          ? "border-flame-500/25 bg-flame-100/35"
          : "border-ink-900/[0.07] bg-white";
  const onDark = dark && !selected;
  const hover = selected ? "" : primary ? "" : glass ? "hover:bg-white/[0.11]" : alert ? "hover:border-flame-500/45" : "hover:border-brand-600/30";
  const iconBox = onDark ? "bg-white/12 text-leaf-400" : alert && !selected ? "bg-flame-500 text-white" : selected ? "hero-shell text-white" : "bg-leaf-100 text-brand-700";
  const valueTone = onDark ? "text-white" : alert && !selected ? "text-flame-500" : "text-brand-900";
  const hintCls = hintTone === "alert" ? `font-semibold ${onDark ? "text-flame-100" : "text-flame-500"}` : hintTone === "good" ? `font-semibold ${onDark ? "text-leaf-400" : "text-brand-700"}` : onDark ? "text-white/70" : "text-ink-600";
  const sm = size === "sm";
  const interactive = Boolean(href || onClick);

  const body = (
    <>
      <span className="flex items-start justify-between gap-2">
        <span className={`min-w-0 text-[0.8rem] font-semibold leading-snug ${onDark ? "text-white/80" : "text-ink-600"}`}>{label}</span>
        {Icon && (
          <span className={`grid shrink-0 place-items-center rounded-lg ${sm ? "size-7" : "size-8"} ${iconBox}`} aria-hidden="true">
            <Icon className={sm ? "size-3.5" : "size-4"} />
          </span>
        )}
      </span>
      <span className={`flex min-w-0 items-baseline gap-1.5 ${sm ? "mt-2" : "mt-3"}`}>
        <span className={`truncate font-extrabold leading-none tracking-tight tabular-nums ${sm ? "text-[1.3rem]" : "text-[1.75rem] lg:text-[2rem]"} ${valueTone}`}>
          {count && typeof value === "number" ? <CountUp value={value} /> : num}
        </span>
        {u && <span className={`shrink-0 text-[0.78rem] font-semibold ${onDark ? "text-white/70" : "text-ink-600"}`}>{u}</span>}
      </span>
      {(hint || href) && (
        <span className={`mt-auto flex items-center justify-between gap-2 ${sm ? "pt-2" : "pt-3"}`}>
          <span className={`min-w-0 truncate text-[0.76rem] ${hintCls}`}>{hint}</span>
          {href && <ChevronRight className={`size-4 shrink-0 transition-transform group-hover:translate-x-0.5 ${onDark ? "text-white/50" : "text-ink-900/25"}`} aria-hidden="true" />}
        </span>
      )}
    </>
  );
  const cls = `group flex h-full w-full min-w-0 flex-col rounded-xl border text-left transition-[border-color,box-shadow,background-color] ${sm ? "p-3" : "p-3.5 lg:p-4"} ${box} ${interactive ? `pressable ${hover}` : ""} ${
    interactive && !dark ? "hover:shadow-[0_10px_24px_-16px_rgb(15_107_78/0.45)]" : ""
  }`;
  if (href) {
    return (
      <Link href={href} onClick={() => tap()} className={cls}>
        {body}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button
        type="button"
        aria-pressed={selected ?? undefined}
        onClick={() => {
          tap();
          onClick();
        }}
        className={cls}
      >
        {body}
      </button>
    );
  }
  return <div className={cls}>{body}</div>;
}

/**
 * Révélation automatique au défilement pour tout un écran : les blocs de premier niveau,
 * les éléments des listes (`.stagger`) et les sections apparaissent en entrant à l'écran,
 * en cascade dans un même groupe. Suit aussi le contenu chargé plus tard (MutationObserver).
 */
const isWrapper = (el) =>
  el.matches(".stagger") || el.querySelector(":scope section, :scope .stagger, :scope .reveal") !== null;

/** Blocs à révéler : on traverse les conteneurs de mise en page pour viser leurs vrais blocs. */
function collectTargets(el, depth = 0, out = []) {
  for (const child of el.children) {
    if (child.matches("[role=alert], [role=status], script, style")) continue;
    if (child.classList.contains("reveal")) continue; // <Reveal> explicite
    if (depth < 3 && isWrapper(child)) collectTargets(child, depth + 1, out);
    else out.push(child);
  }
  return out;
}

export function useAutoReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root || prefersReducedMotion() || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.dataset.autoReveal = "in";
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    // État porté par un attribut data (React ne le réécrit pas, contrairement à className),
    // et suivi par exécution de l'effet : un double montage (StrictMode) ré-observe tout.
    const seen = new WeakSet();
    const scan = () => {
      collectTargets(root).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (el.dataset.autoReveal === "in") return;
        const index = Array.prototype.indexOf.call(el.parentElement?.children || [], el);
        el.style.setProperty("--reveal-delay", `${Math.min(Math.max(index, 0), 5) * 70}ms`);
        el.dataset.autoReveal = "";
        io.observe(el);
      });
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(root, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io.disconnect();
    };
  }, []);
  return ref;
}

/** Contenu sous l'en-tête, sur le fond gris clair. */
export function Content({ children, className = "", wide = true }) {
  const ref = useAutoReveal();
  return (
    <main ref={ref} className={`pb-tabbar relative px-5 pt-7 lg:mx-auto ${wide ? "lg:max-w-none xl:px-10" : "lg:max-w-6xl"} lg:px-8 lg:pb-12 lg:pt-8 ${className}`}>
      {children}
    </main>
  );
}

/** Titre de section : pictogramme, titre, compteur, lien « Tout voir ». */
export function SectionTitle({ icon: Icon, iconClass = "text-brand-700", title, count, href, linkLabel = "Tout voir" }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-[1.2rem] font-bold tracking-tight text-brand-900 lg:text-[1.35rem]">
        {Icon && <Icon className={`size-5 ${iconClass}`} strokeWidth={2.2} aria-hidden="true" />}
        {title}
        {count > 0 && <span className="grid min-w-6 place-items-center rounded-full bg-flame-500 px-1.5 text-xs font-bold leading-6 text-white">{count}</span>}
      </h2>
      {href && (
        <Link href={href} onClick={() => tap()} className="flex shrink-0 items-center gap-0.5 text-[0.85rem] font-semibold text-brand-700">
          {linkLabel}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

/** Icône de service sur fond vert pâle. */
export function IconTile({ icon: Icon, size = "md", tone = "bg-leaf-100 text-brand-700" }) {
  const dims = size === "lg" ? "size-16 rounded-[1.35rem]" : "size-14 rounded-2xl";
  return (
    <span className={`grid shrink-0 place-items-center ${dims} ${tone}`} aria-hidden="true">
      <Icon className={size === "lg" ? "size-8" : "size-7"} strokeWidth={1.9} />
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* En-tête des écrans secondaires : dégradé, losanges, titre centré.   */
/* ------------------------------------------------------------------ */

export function Header({ title, subtitle, back, action, narrow = false }) {
  const y = useScrollY();
  const calm = prefersReducedMotion();
  const fade = calm ? 1 : Math.max(0, 1 - y / 120);
  return (
    <>
      {/* Barre compacte : titre centré et retour, quand l'en-tête est sorti de l'écran. */}
      <div
        className={`pt-safe fixed inset-x-0 top-0 z-40 border-b border-ink-900/[0.05] bg-white/75 px-4 pb-2 backdrop-blur-xl transition-[transform,opacity] duration-300 lg:hidden ${
          y > 110 ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0"
        }`}
        aria-hidden={y <= 110}
      >
        <div className="grid grid-cols-[2.5rem_1fr_2.5rem] items-center gap-2 text-brand-900">
          {back ? <BackButton back={back} className="!ml-0" /> : <span />}
          <p className="truncate text-center text-[1rem] font-bold">{title}</p>
          <span />
        </div>
      </div>
      <header
        className={`pt-safe relative px-5 pb-2 text-ink-900 lg:mx-auto ${narrow ? "lg:max-w-3xl" : "lg:max-w-none xl:px-10"} lg:px-8 lg:pt-6`}
      >
        <div className="flex h-12 items-center justify-between gap-3 pt-2 lg:h-auto lg:pt-0">
          {back ? <BackButton back={back} boxed className="!ml-0 size-10 rounded-xl border border-ink-900/[0.08] bg-white text-ink-900 lg:size-9" /> : <span className="size-10 lg:hidden" />}
          {action || null}
        </div>
        <div className="lg:!transform-none lg:!opacity-100" style={calm ? undefined : { transform: `translate3d(0, ${Math.min(y, 160) * 0.25}px, 0)`, opacity: fade }}>
          <div className="hero-text">
            {title && <h1 className="mt-3 text-balance text-[1.6rem] font-bold leading-[1.15] tracking-tight text-brand-900 lg:text-[1.75rem]">{title}</h1>}
            {subtitle && <p className="mt-1 max-w-2xl text-[0.9rem] leading-snug text-ink-600">{subtitle}</p>}
          </div>
        </div>
      </header>
    </>
  );
}

export function Screen({ children, className = "", tabbar = true, narrow = false }) {
  const ref = useAutoReveal();
  return (
    <main ref={ref} className={`px-5 pt-6 ${tabbar ? "pb-tabbar" : "pb-safe"} lg:mx-auto ${narrow ? "lg:max-w-3xl" : "lg:max-w-none xl:px-10"} lg:px-8 lg:pb-12 ${className}`}>
      {children}
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Briques                                                             */
/* ------------------------------------------------------------------ */

export function Card({ children, className = "", href, onClick }) {
  const cls = `relative block overflow-hidden rounded-[1.6rem] bg-white p-4 shadow-card ${href || onClick ? "pressable" : ""} ${className}`;
  if (href) {
    return (
      <Link href={href} className={cls} onClick={() => tap()}>
        {children}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={`${cls} w-full text-left`}>
        {children}
      </button>
    );
  }
  return <div className={cls}>{children}</div>;
}

const VARIANTS = {
  primary: "btn-primary text-white uppercase tracking-[0.06em]",
  solid: "btn-primary text-white shadow-[0_16px_30px_-14px_rgb(15_107_78/0.75)]",
  outline: "border-2 border-brand-700/20 bg-white text-brand-700 shadow-card",
  ghost: "border-2 border-brand-700/20 bg-white text-brand-700 shadow-card",
  white: "bg-white text-brand-700 shadow-[0_12px_28px_-12px_rgb(4_44_34/0.55)]",
  accent: "bg-flame-500 text-white shadow-[0_6px_14px_-6px_rgb(241_90_36/0.6)]",
  danger: "bg-coral-100 text-coral-800",
  soft: "bg-leaf-100 text-brand-700",
};

/**
 * Bouton pilule. `icon` : pictogramme animé affiché après le libellé ;
 * `iconAnim` : classe d'animation (icon-nudge, icon-draw, icon-plus, icon-wiggle…).
 */
export function Button({ children, variant = "primary", loading, className = "", block = true, icon: Icon, iconAnim = "icon-nudge", ...props }) {
  return (
    <button
      type="button"
      {...props}
      onClick={(e) => {
        tap();
        props.onClick?.(e);
      }}
      disabled={props.disabled || loading}
      className={`group cta inline-flex h-14 items-center justify-center gap-2.5 rounded-full px-6 text-[1rem] font-semibold disabled:opacity-50 ${
        block ? "w-full" : ""
      } ${VARIANTS[variant] || VARIANTS.primary} ${className}`}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
      {Icon && !loading && <Icon className={`size-5 shrink-0 ${iconAnim}`} strokeWidth={2.4} aria-hidden="true" />}
    </button>
  );
}

export function Field({ label, hint, as = "input", options, className = "", ...props }) {
  const base =
    "w-full rounded-2xl border border-ink-900/10 bg-white px-4 text-[1rem] outline-none focus:border-brand-700 focus:ring-2 focus:ring-brand-700/15";
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-sm font-semibold text-ink-900/75">{label}</span>
      {as === "select" ? (
        <select {...props} className={`${base} h-13 appearance-none`}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : as === "textarea" ? (
        <textarea {...props} className={`${base} min-h-28 py-3`} />
      ) : (
        <input {...props} className={`${base} h-13`} />
      )}
      {hint && <span className="mt-1 block text-xs text-ink-600">{hint}</span>}
    </label>
  );
}

export function Badge({ children, tone = "bg-leaf-100 text-brand-700" }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-[0.8rem] font-bold ${tone}`}>{children}</span>;
}

export function Alert({ children, tone = "error" }) {
  if (!children) return null;
  const cls = tone === "error" ? "bg-coral-100 text-coral-800" : "bg-leaf-100 text-brand-800";
  return (
    <p className={`rounded-2xl px-4 py-3 text-sm font-medium ${cls}`} role={tone === "error" ? "alert" : "status"}>
      {children}
    </p>
  );
}

export function Empty({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[1.6rem] border-2 border-dashed border-ink-900/10 bg-white/50 px-6 py-10 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-leaf-100 text-brand-700">
        <Icon className="icon-beat size-6" aria-hidden="true" />
      </span>
      {title && <p className="text-base font-bold">{title}</p>}
      {children && <p className="max-w-xs text-sm text-ink-600">{children}</p>}
      {action}
    </div>
  );
}

export function Skeleton({ rows = 3 }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Chargement">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-[1.6rem] bg-ink-900/[0.06]" />
      ))}
    </div>
  );
}

export function Stars({ value = 0, size = "size-4", onChange }) {
  return (
    <span className="inline-flex items-center gap-1" role={onChange ? "radiogroup" : "img"} aria-label={onChange ? "Note" : `${value} sur 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icon = <Star className={`${size} ${n <= value ? "fill-sun-400 text-sun-400" : "text-ink-900/20"}`} aria-hidden="true" />;
        return onChange ? (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={n === value}
            aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
            onClick={() => {
              tap();
              onChange(n);
            }}
            className="pressable p-1"
          >
            {icon}
          </button>
        ) : (
          <span key={n}>{icon}</span>
        );
      })}
    </span>
  );
}

export function Segmented({ value, onChange, items }) {
  return (
    <div className="flex rounded-2xl bg-ink-900/[0.06] p-1 lg:max-w-md" role="tablist">
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          role="tab"
          aria-selected={value === it.value}
          onClick={() => {
            tap();
            onChange(it.value);
          }}
          className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-colors ${value === it.value ? "bg-white text-ink-900 shadow-sm" : "text-ink-600"}`}
        >
          {it.label}
          {it.count != null && it.count > 0 && <span className="ml-1.5 rounded-full bg-flame-500 px-1.5 text-[0.7rem] text-white">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Feuille modale ancrée en bas (mobile) ou fenêtre centrée (desktop). */
export function Sheet({ open, onClose, title, children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;
  // Portail : un parent animé (transform) piégerait sinon le voile « fixed ».
  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col justify-end lg:items-center lg:justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-ink-900/40" onClick={onClose} aria-label="Fermer" />
      <div className="sheet-in pb-safe relative max-h-[88vh] overflow-y-auto rounded-t-[2rem] bg-paper px-5 pt-3 lg:w-full lg:max-w-lg lg:rounded-[2rem] lg:px-7 lg:pt-6">
        <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-ink-900/15 lg:hidden" aria-hidden="true" />
        <div className="mb-4 flex items-center justify-between gap-3">
          {title ? <h2 className="text-xl font-extrabold">{title}</h2> : <span />}
          <button
            type="button"
            onClick={onClose}
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-ink-900/[0.08] bg-white text-ink-600 transition-colors hover:text-ink-900"
            aria-label="Fermer"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
        {children}
        <div className="h-4" />
      </div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ */
/* Écrans d'accès (connexion, inscription) : plein dégradé, formes     */
/* fluides, champs soulignés blancs, boutons pilule blancs.            */
/* ------------------------------------------------------------------ */

/** Formes fluides du fond : dérivent lentement, et glissent moins vite que le contenu au défilement. */
function Blobs({ y = 0 }) {
  return (
    <svg
      className="pointer-events-none absolute inset-0 h-full w-full"
      viewBox="0 0 400 860"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ transform: `translate3d(0, ${y * 0.25}px, 0)` }}
    >
      <path className="blob-a" d="M250 0 C 170 90, 230 190, 150 300 C 80 400, 0 420, 0 560 L0 0 Z" fill="rgb(255 255 255 / 0.07)" />
      <path className="blob-b" d="M400 260 C 330 330, 360 470, 300 560 C 240 650, 120 700, 70 860 L400 860 Z" fill="rgb(70 196 111 / 0.14)" />
      <path className="blob-c" d="M400 0 L400 170 C 340 150, 300 80, 320 0 Z" fill="rgb(4 44 34 / 0.18)" />
    </svg>
  );
}

/**
 * Écran d'accès : une seule entrée orchestrée — le logo se pose, le nom puis le titre
 * glissent, les champs arrivent un par un, puis le pied de page.
 */
export function AuthShell({ title = "Bienvenue !", back, children, footer }) {
  const y = useScrollY();
  const calm = prefersReducedMotion();
  return (
    <div className="hero-bg relative flex min-h-dvh flex-col overflow-hidden text-white">
      <Blobs y={calm ? 0 : y} />
      <div className="pt-safe pb-safe relative mx-auto flex w-full max-w-md flex-1 flex-col px-8">
        <div className="flex h-12 items-center">{back && <BackButton back={back} />}</div>
        <div className="mt-2 flex flex-col items-center">
          <span className="logo-pop relative grid size-24 place-items-center rounded-[1.8rem] bg-white shadow-xl">
            <span className="logo-ring absolute -inset-2 rounded-[2.2rem] border border-white/40" aria-hidden="true" />
            <img src="/icone-512.png" alt="" className="size-16 rounded-xl" />
          </span>
          <p className="auth-in mt-3 text-[2rem] font-bold tracking-tight" style={{ "--d": "220ms" }}>
            SaaCare
          </p>
        </div>
        <h1 className="auth-in mt-10 text-[2.4rem] font-bold leading-tight tracking-tight" style={{ "--d": "340ms" }}>
          {title}
        </h1>
        <div className="auth-seq mt-6 flex flex-1 flex-col">{children}</div>
        {footer && (
          <div className="auth-in mt-10 flex flex-col items-center gap-3 pb-6 text-center" style={{ "--d": "900ms" }}>
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* ----- Écrans d'accès, thème clair ----- */

/** Halo vert du haut de l'écran clair : trois nappes floues qui dérivent, trame de points qui s'efface. */
export function Aurora({ y = 0 }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 h-[30rem] overflow-hidden" aria-hidden="true" style={{ transform: `translate3d(0, ${y * 0.3}px, 0)` }}>
      <span className="blob-a absolute -left-24 -top-28 size-80 rounded-full bg-leaf-400/60 blur-3xl" />
      <span className="blob-b absolute -right-20 -top-16 size-80 rounded-full bg-brand-600/40 blur-3xl" />
      <span className="blob-c absolute left-1/3 top-28 size-56 rounded-full bg-sun-400/30 blur-3xl" />
      <span className="aurora-dots absolute inset-0" />
    </div>
  );
}

/**
 * Écran d'accès clair : logo et nom en ligne, grand titre aligné à gauche, sous-titre,
 * puis le formulaire. Même entrée orchestrée que la version sombre.
 */
export function LightAuthShell({ title, subtitle, back, children, footer }) {
  // Thème de l'application : fond clair uni ; sur bureau, deux panneaux flottants
  // (vert à gauche pour la promesse, clair à droite pour le formulaire), comme le tableau de bord.
  return (
    <div className="auth-light flex min-h-dvh bg-[#f7f9f6] text-ink-900 lg:gap-4 lg:bg-[#eef1ec] lg:p-4">
      <aside className="hero-shell relative hidden w-[42%] max-w-xl flex-col justify-between overflow-hidden rounded-[1.6rem] p-10 text-white lg:flex" aria-hidden="true">
        <span className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-white">
            <img src="/logo-mark.png" alt="" className="h-5 w-auto" />
          </span>
          <span className="text-[1.2rem] font-extrabold tracking-tight">SaaCare</span>
        </span>
        <div>
          <p className="text-balance text-[2.2rem] font-bold leading-[1.1] tracking-tight">Des professionnels vérifiés, chez vous à Kinshasa.</p>
          <ul className="mt-8 flex flex-col gap-3 text-[0.95rem] text-white/85">
            {["Sept contrôles avant chaque première mission", "Suivi de vos commandes en temps réel", "Paiement libéré après votre validation"].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-white/12 text-leaf-400">
                  <Check className="size-4" strokeWidth={2.6} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[0.82rem] text-white/60">Des services qui vous accompagnent.</p>
      </aside>

      <main className="flex min-h-dvh flex-1 flex-col lg:min-h-0 lg:rounded-[1.6rem] lg:bg-[#f7f9f6] lg:ring-1 lg:ring-ink-900/[0.05]">
        <div className="pt-safe pb-safe mx-auto flex w-full max-w-md flex-1 flex-col px-6 lg:justify-center lg:py-10">
          <div className="flex h-12 items-center justify-between">
            {back ? (
              <BackButton back={back} boxed className="!ml-0 size-10 rounded-xl border border-ink-900/[0.08] bg-white text-ink-900" />
            ) : (
              <span className="flex items-center gap-2 lg:hidden">
                <img src="/logo-mark.png" alt="" width={364} height={257} className="h-6 w-auto" />
                <span className="text-[1.1rem] font-extrabold tracking-tight text-brand-800">SaaCare</span>
              </span>
            )}
          </div>
          <h1 className="auth-in mt-8 text-balance text-[1.75rem] font-bold leading-[1.15] tracking-tight text-brand-900 lg:mt-4" style={{ "--d": "120ms" }}>
            {title}
          </h1>
          {subtitle && (
            <p className="auth-in mt-2 max-w-sm text-[0.95rem] leading-relaxed text-ink-600" style={{ "--d": "200ms" }}>
              {subtitle}
            </p>
          )}
          <div className="auth-seq mt-8 flex flex-1 flex-col lg:flex-none">{children}</div>
          {footer && (
            <div className="auth-in mt-10 pb-6 lg:pb-0" style={{ "--d": "700ms" }}>
              {footer}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/** Champ clair à libellé flottant : le libellé remonte au focus ou dès qu'une valeur est saisie. */
const SOFT_BOX =
  "h-16 w-full rounded-xl border border-ink-900/[0.09] bg-white pb-2 pt-6 text-[1rem] font-medium text-ink-900 outline-none transition-[border-color,box-shadow] duration-200 focus:border-brand-600 focus:ring-4 focus:ring-brand-600/12";
const SOFT_LABEL_UP = "top-[1.15rem] text-[0.72rem] font-semibold";

/**
 * Champ clair à libellé flottant : le libellé remonte au focus ou dès qu'une valeur est saisie.
 * `as="select"` (avec `options`) : libellé toujours en haut, chevron à droite.
 */
export function SoftField({ label, icon: Icon, trailing, as = "input", options = [], className = "", inputClassName = "", ...props }) {
  const pad = `${Icon ? "pl-12" : "pl-4"} ${trailing || as === "select" ? "pr-14" : "pr-4"}`;
  return (
    <label className={`group relative block ${className}`}>
      {Icon && (
        <Icon
          className="pointer-events-none absolute left-4 top-1/2 z-10 size-5 -translate-y-1/2 text-ink-600/70 transition-colors group-focus-within:text-brand-700"
          strokeWidth={2}
          aria-hidden="true"
        />
      )}
      {as === "select" ? (
        <>
          <select {...props} className={`peer appearance-none ${SOFT_BOX} ${pad} ${inputClassName}`}>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <span className={`pointer-events-none absolute -translate-y-1/2 text-ink-600 peer-focus:text-brand-700 ${SOFT_LABEL_UP} ${Icon ? "left-12" : "left-4"}`}>{label}</span>
          <ChevronDown className="pointer-events-none absolute right-5 top-1/2 size-5 -translate-y-1/2 text-ink-600" aria-hidden="true" />
        </>
      ) : (
        <>
          <input placeholder=" " {...props} className={`peer ${SOFT_BOX} ${pad} ${inputClassName}`} />
          <span
            className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-[1rem] text-ink-600 transition-all duration-200 peer-focus:top-[1.15rem] peer-focus:text-[0.72rem] peer-focus:font-semibold peer-focus:text-brand-700 peer-[:not(:placeholder-shown)]:top-[1.15rem] peer-[:not(:placeholder-shown)]:text-[0.72rem] peer-[:not(:placeholder-shown)]:font-semibold ${
              Icon ? "left-12" : "left-4"
            }`}
          >
            {label}
          </span>
        </>
      )}
      {trailing && <span className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</span>}
    </label>
  );
}

/**
 * Liste moderne : un champ qui ouvre une feuille avec recherche, groupes alphabétiques
 * et coche sur la valeur retenue. `onChange` reçoit un pseudo-événement ({ target: { value } })
 * pour remplacer un <select> sans toucher au code appelant.
 */
export function PickerField({ label, icon: Icon, value, onChange, options = [], title, searchPlaceholder = "Rechercher", className = "" }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = options.find((o) => String(o.value) === String(value));
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const pick = (o) => {
    tap();
    onChange?.({ target: { value: o.value } });
    close();
  };

  const q = fold(query.trim());
  const shown = q ? options.filter((o) => fold(String(o.label)).includes(q)) : options;
  const groups = [];
  for (const o of shown) {
    const letter = String(o.label).charAt(0).toUpperCase();
    const g = groups.at(-1);
    if (g && g.letter === letter) g.items.push(o);
    else groups.push({ letter, items: [o] });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          tap();
          setOpen(true);
        }}
        aria-haspopup="dialog"
        className={`group relative flex h-16 w-full items-center rounded-2xl border border-ink-900/[0.08] bg-white pb-2 pt-6 text-left shadow-[0_1px_2px_rgb(19_32_27/0.05)] outline-none transition-[border-color,box-shadow] duration-200 focus-visible:border-brand-600 focus-visible:ring-4 focus-visible:ring-brand-600/12 ${
          Icon ? "pl-12" : "pl-4"
        } pr-12 ${className}`}
      >
        {Icon && <Icon className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-600/70" strokeWidth={2} aria-hidden="true" />}
        <span className={`pointer-events-none absolute top-[1.15rem] -translate-y-1/2 text-[0.72rem] font-semibold text-ink-600 ${Icon ? "left-12" : "left-4"}`}>{label}</span>
        <span className="block truncate text-[1rem] font-medium text-ink-900">{current?.label || "Choisir"}</span>
        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-ink-600 transition-transform group-active:translate-y-[-40%]" aria-hidden="true" />
      </button>

      <Sheet open={open} onClose={close} title={title || label}>
        {options.length > 8 && (
          <label className="relative mb-3 block">
            <span className="sr-only">{searchPlaceholder}</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-600" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-12 w-full rounded-full bg-white pl-11 pr-4 text-[0.95rem] text-ink-900 shadow-card outline-none placeholder:text-ink-600/70 focus:ring-2 focus:ring-brand-600/40"
            />
          </label>
        )}
        {current && !q && (
          <div className="mb-3 flex items-center gap-2 rounded-2xl bg-leaf-100 px-3 py-2.5 text-[0.85rem] text-brand-800">
            <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden="true" />
            <span>
              Sélection actuelle : <strong>{current.label}</strong>
            </span>
          </div>
        )}
        {shown.length ? (
          <div role="listbox" aria-label={title || label} className="flex flex-col gap-3">
            {groups.map((g) => (
              <div key={g.letter}>
                <p className="px-3 pb-1 text-[0.75rem] font-bold text-ink-600">{g.letter}</p>
                <ul className="divide-y divide-ink-900/[0.05] overflow-hidden rounded-2xl bg-white shadow-card">
                  {g.items.map((o) => {
                    const on = String(o.value) === String(value);
                    return (
                      <li key={o.value}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={on}
                          onClick={() => pick(o)}
                          className={`pressable flex w-full items-center gap-3 px-4 py-3.5 text-left ${on ? "bg-leaf-50" : ""}`}
                        >
                          <span className={`min-w-0 flex-1 truncate ${on ? "font-bold text-brand-800" : "font-medium text-ink-900"}`}>{o.label}</span>
                          {o.hint && <span className="shrink-0 text-[0.78rem] text-ink-600">{o.hint}</span>}
                          <span
                            className={`grid size-5 shrink-0 place-items-center rounded-full ${on ? "bg-brand-700 text-white" : "border-2 border-ink-900/15"}`}
                            aria-hidden="true"
                          >
                            {on && <Check className="size-3" strokeWidth={3.5} />}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="px-3 py-6 text-center text-sm text-ink-600">Aucun résultat pour « {query} ».</p>
        )}
      </Sheet>
    </>
  );
}

/** Champ souligné blanc des écrans d'accès. */
export function LineField({ label, as = "input", options, trailing, className = "", ...props }) {
  const base =
    "peer w-full border-0 border-b border-white/60 bg-transparent px-1 pb-3 pt-2 text-[1.05rem] text-white placeholder:text-white/85 outline-none focus:border-white focus:border-b-2";
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{label}</span>
      {as === "select" ? (
        <select {...props} className={`${base} appearance-none [&>option]:text-ink-900`}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input placeholder={label} {...props} className={`${base} ${trailing ? "pr-11" : ""}`} />
      )}
      {trailing && <span className="absolute bottom-1.5 right-0">{trailing}</span>}
    </label>
  );
}

/** Ligne de la liste des pays (feuille d'indicatifs). */
function CountryRow({ c, active, onPick }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onPick(c)}
        className={`pressable flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left ${active ? "bg-leaf-100" : "hover:bg-white"}`}
        aria-current={active ? "true" : undefined}
      >
        <span className="text-[1.45rem] leading-none" aria-hidden="true">{c.flag}</span>
        <span className={`min-w-0 flex-1 truncate ${active ? "font-bold text-brand-800" : "font-medium text-ink-900"}`}>{c.name}</span>
        <span className="shrink-0 text-sm font-semibold tabular-nums text-ink-600">{c.dial}</span>
        {active && <Check className="size-4 shrink-0 text-brand-700" strokeWidth={3} aria-hidden="true" />}
      </button>
    </li>
  );
}

/**
 * Téléphone avec choix de l'indicatif : pastille drapeau + code (ouvre la liste des pays),
 * puis le numéro local. Un numéro collé au format « +33 … » bascule le pays tout seul.
 * `country` = code ISO (ex. « CD »), `value` = numéro local sans indicatif.
 */
export function PhoneField({ label = "Téléphone", tone = "dark", country: iso = "CD", onCountryChange, value, onChange, className = "", ...props }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const country = countryByIso(iso);

  const handleInput = (e) => {
    const raw = e.target.value;
    const intl = splitInternational(raw, iso);
    if (intl) {
      onCountryChange?.(intl.country.iso);
      onChange?.(intl.rest);
      return;
    }
    onChange?.(raw.replace(/[^\d\s.-]/g, ""));
  };

  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const pick = (c) => {
    tap();
    onCountryChange?.(c.iso);
    close();
  };

  const q = fold(query.trim()).replace(/^\+/, "");
  const list = q ? COUNTRIES.filter((c) => fold(c.name).includes(q) || c.dial.slice(1).startsWith(q) || c.iso.toLowerCase() === q) : null;
  const rows = (items) => (
    <ul className="flex flex-col">
      {items.map((c) => (
        <CountryRow key={c.iso} c={c} active={c.iso === country.iso} onPick={pick} />
      ))}
    </ul>
  );

  const openSheet = () => {
    tap();
    setOpen(true);
  };

  const sheet = (
    <Sheet open={open} onClose={close} title="Indicatif du pays">
      <label className="relative mb-3 block">
        <span className="sr-only">Rechercher un pays ou un indicatif</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-ink-600" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Pays ou indicatif"
          className="h-12 w-full rounded-full bg-white pl-11 pr-4 text-[0.95rem] text-ink-900 shadow-card outline-none placeholder:text-ink-600/70 focus:ring-2 focus:ring-brand-600/40"
        />
      </label>
      {list ? (
        list.length ? (
          rows(list)
        ) : (
          <p className="px-3 py-6 text-center text-sm text-ink-600">Aucun pays ne correspond à « {query} ».</p>
        )
      ) : (
        <>
          <h3 className="px-3 pb-1 pt-1 text-[0.8rem] font-semibold text-ink-600">Les plus utilisés</h3>
          {rows(FREQUENT_COUNTRIES)}
          <h3 className="px-3 pb-1 pt-4 text-[0.8rem] font-semibold text-ink-600">Tous les pays</h3>
          {rows(COUNTRIES.slice(FREQUENT_COUNTRIES.length))}
        </>
      )}
    </Sheet>
  );

  // Thème clair : une seule carte, indicatif à gauche, séparateur, numéro à libellé flottant.
  if (tone === "light") {
    return (
      <div
        className={`relative flex h-16 items-stretch rounded-2xl border border-ink-900/[0.08] bg-white shadow-[0_1px_2px_rgb(19_32_27/0.05)] transition-[border-color,box-shadow] duration-200 focus-within:border-brand-600 focus-within:ring-4 focus-within:ring-brand-600/12 ${className}`}
      >
        <button
          type="button"
          onClick={openSheet}
          className="pressable flex shrink-0 items-center gap-1.5 rounded-l-2xl pl-4 pr-3 text-[1rem] font-semibold text-ink-900 outline-none focus-visible:bg-leaf-50"
          aria-label={`Indicatif : ${country.name} ${country.dial}. Changer`}
          aria-haspopup="dialog"
        >
          <span className="text-[1.3rem] leading-none" aria-hidden="true">{country.flag}</span>
          <span className="tabular-nums">{country.dial}</span>
          <ChevronDown className="size-4 text-ink-600" strokeWidth={2.6} aria-hidden="true" />
        </button>
        <span className="my-3.5 w-px bg-ink-900/10" aria-hidden="true" />
        <label className="relative block min-w-0 flex-1">
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder=" "
            value={value}
            onChange={handleInput}
            {...props}
            className="peer h-full w-full rounded-r-2xl bg-transparent pb-2 pl-3.5 pr-4 pt-6 text-[1rem] font-medium text-ink-900 outline-none"
          />
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[1rem] text-ink-600 transition-all duration-200 peer-focus:top-[1.15rem] peer-focus:text-[0.72rem] peer-focus:font-semibold peer-focus:text-brand-700 peer-[:not(:placeholder-shown)]:top-[1.15rem] peer-[:not(:placeholder-shown)]:text-[0.72rem] peer-[:not(:placeholder-shown)]:font-semibold">
            {label}
          </span>
        </label>
        {sheet}
      </div>
    );
  }

  return (
    <div className={`relative flex items-end gap-3 ${className}`}>
      <button
        type="button"
        onClick={openSheet}
        className="pressable flex shrink-0 items-center gap-1.5 border-b border-white/60 px-1 pb-3 pt-2 text-[1.05rem] font-semibold text-white outline-none focus-visible:border-b-2 focus-visible:border-white"
        aria-label={`Indicatif : ${country.name} ${country.dial}. Changer`}
        aria-haspopup="dialog"
      >
        <span className="text-[1.3rem] leading-none" aria-hidden="true">{country.flag}</span>
        <span className="tabular-nums">{country.dial}</span>
        <ChevronDown className="size-4 text-white/80" strokeWidth={2.6} aria-hidden="true" />
      </button>
      <label className="relative block min-w-0 flex-1">
        <span className="sr-only">{label}</span>
        <input
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder={label}
          value={value}
          onChange={handleInput}
          {...props}
          className="peer w-full border-0 border-b border-white/60 bg-transparent px-1 pb-3 pt-2 text-[1.05rem] text-white placeholder:text-white/85 outline-none focus:border-b-2 focus:border-white"
        />
      </label>
      {sheet}
    </div>
  );
}

/** Message d'erreur / info lisible sur le dégradé. */
export function AuthAlert({ children, tone = "error" }) {
  if (!children) return null;
  return (
    <p
      className={`rounded-2xl px-4 py-3 text-sm font-semibold ${tone === "error" ? "bg-white text-coral-800" : "bg-white/15 text-white"}`}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}
