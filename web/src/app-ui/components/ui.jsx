"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Inbox, Loader2, Star } from "lucide-react";
import { tap } from "@/app-ui/lib/native";
import { initials } from "@/app-ui/lib/format";

/* ------------------------------------------------------------------ */
/* Copie conforme des composants de l'application mobile (mobile/src/components/ui.jsx),
   utilisée par le back-office web pour en reprendre exactement le design. */

/* En-tête vert (« hero ») : vagues décoratives, salutation, avatar.   */
/* ------------------------------------------------------------------ */

export function Avatar({ name, online = true, href = null }) {
  const Tag = href ? Link : "span";
  return (
    <Tag
      {...(href ? { href, onClick: () => tap() } : {})}
      className="app-pressable relative grid size-13 shrink-0 place-items-center rounded-full border-2 border-leaf-500/70 bg-brand-950 text-lg font-bold text-white shadow-lg"
      aria-label={href ? "Mon profil" : undefined}
    >
      {initials(name)}
      {online && <span className="absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-brand-900 bg-leaf-500" aria-hidden="true" />}
    </Tag>
  );
}

export function Hero({ title, subtitle, user, back, children, compact = false }) {
  const router = useRouter();
  // En-tête de page sobre sur fond clair (thème de l'application), sur mobile comme sur bureau.
  return (
    <header className="pt-safe relative px-5 pb-2 text-ink-900 lg:px-8 lg:pt-8 xl:px-10">
      <div className={`relative flex items-end justify-between gap-3 ${compact ? "pb-2" : ""}`}>
        <div className="min-w-0 pt-1">
          {back && (
            <button
              type="button"
              onClick={() => {
                tap();
                if (window.history.length > 1) router.back();
                else router.replace(back);
              }}
              className="app-pressable mb-3 grid size-10 place-items-center rounded-xl border border-ink-900/[0.08] bg-white text-ink-900"
              aria-label="Retour"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
          )}
          {title && <h1 className="mt-4 text-balance text-[1.7rem] font-bold leading-[1.15] tracking-tight text-brand-900 lg:mt-0 lg:text-[1.9rem]">{title}</h1>}
          {subtitle && <p className="mt-1 max-w-2xl text-[0.9rem] leading-snug text-ink-600">{subtitle}</p>}
        </div>
        {user && (
          <span className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-ink-900/[0.08] bg-white pl-1.5 pr-3 text-[0.85rem] font-semibold text-ink-900">
            <span className="app-hero-bg grid size-7 place-items-center rounded-lg text-[0.72rem] font-bold text-white">{initials(user.fullName)}</span>
            <span className="hidden sm:inline">{String(user.fullName || "").split(/\s+/)[0]}</span>
          </span>
        )}
      </div>
      {children && <div className="relative mt-5">{children}</div>}
    </header>
  );
}

/** Carte statistique translucide posée sur l'en-tête. */
export function StatCard({ icon: Icon, label, value, extra, href }) {
  const body = (
    <>
      <span className="grid size-12 place-items-center rounded-2xl bg-[#3f9a52] shadow-inner">
        <Icon className="size-6 text-sun-400" strokeWidth={2} aria-hidden="true" />
      </span>
      <p className="mt-4 text-[0.78rem] font-semibold uppercase tracking-[0.06em] text-white/80">{label}</p>
      <p className="mt-0.5 truncate text-[1.55rem] font-extrabold leading-tight tracking-tight min-[400px]:text-[1.85rem] lg:text-[2.1rem]">
        {value}
        {extra && <span className="ml-1.5 text-base font-semibold text-white/70">{extra}</span>}
      </p>
      <svg className="pointer-events-none absolute -bottom-px -right-px h-16 w-24" viewBox="0 0 96 64" aria-hidden="true">
        <path d="M96 0 C 80 34, 52 56, 0 64 L96 64 Z" fill="rgb(70 196 111 / 0.28)" />
      </svg>
    </>
  );
  const cls = "app-glass relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.6rem] p-4 text-white lg:p-5";
  if (href) {
    return (
      <Link href={href} onClick={() => tap()} className={`app-pressable ${cls}`}>
        {body}
      </Link>
    );
  }
  return <div className={cls}>{body}</div>;
}

/** Feuille blanche qui chevauche l'en-tête (mobile) ; conteneur centré (desktop). */
export function Content({ children, className = "" }) {
  return (
    <main
      className={`@container app-screen-in pb-tabbar relative w-full px-5 pt-6 lg:px-8 lg:pb-12 lg:pt-6 xl:px-10 ${className}`}
    >
      {children}
    </main>
  );
}

/** Titre de section : pictogramme, titre, compteur, lien « Tout voir ». */
export function SectionTitle({ icon: Icon, iconClass = "text-brand-700", title, count, href, linkLabel = "Tout voir" }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 text-[1.35rem] font-extrabold tracking-tight lg:text-[1.5rem]">
        {Icon && <Icon className={`size-6 ${iconClass}`} strokeWidth={2} aria-hidden="true" />}
        {title}
        {count > 0 && <span className="grid min-w-7 place-items-center rounded-full bg-flame-500 px-1.5 text-sm font-bold leading-7 text-white">{count}</span>}
      </h2>
      {href && (
        <Link href={href} onClick={() => tap()} className="flex shrink-0 items-center gap-0.5 text-[0.95rem] font-semibold text-brand-700">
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
/* En-tête clair des écrans secondaires.                               */
/* ------------------------------------------------------------------ */

export function Header({ title, subtitle, back, action, narrow = false }) {
  const router = useRouter();
  return (
    <header className={`pt-safe sticky top-0 z-20 bg-[#f7f9f6]/90 px-5 pb-3 backdrop-blur-md lg:static lg:mx-auto ${narrow ? "lg:max-w-3xl" : "lg:max-w-none xl:px-10"} lg:bg-transparent lg:px-8 lg:pt-8 lg:backdrop-blur-none`}>
      <div className="flex min-h-10 items-center justify-between gap-3">
        {back ? (
          <button
            type="button"
            onClick={() => {
              tap();
              if (window.history.length > 1) router.back();
              else router.replace(back);
            }}
            className="app-pressable -ml-1 grid size-10 place-items-center rounded-xl border border-ink-900/[0.08] bg-white text-ink-900"
            aria-label="Retour"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </button>
        ) : (
          <span />
        )}
        {action}
      </div>
      {title && <h1 className="mt-2 text-[1.9rem] font-extrabold leading-tight tracking-tight lg:text-[2.2rem]">{title}</h1>}
      {subtitle && <p className="mt-1 text-sm text-ink-600">{subtitle}</p>}
    </header>
  );
}

export function Screen({ children, className = "", tabbar = true, narrow = false }) {
  return (
    <main className={`app-screen-in px-5 ${tabbar ? "pb-tabbar" : "pb-safe"} lg:mx-auto ${narrow ? "lg:max-w-3xl" : "lg:max-w-none xl:px-10"} lg:px-8 lg:pb-12 ${className}`}>{children}</main>
  );
}

/* ------------------------------------------------------------------ */
/* Briques                                                             */
/* ------------------------------------------------------------------ */

export function Card({ children, className = "", href, onClick }) {
  const cls = `relative block overflow-hidden rounded-2xl border border-ink-900/[0.07] bg-white p-4 ${href || onClick ? "app-pressable" : ""} ${className}`;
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
  primary: "app-btn-primary text-white",
  outline: "border border-ink-900/10 bg-white text-ink-900",
  ghost: "border border-ink-900/10 bg-white text-ink-900",
  accent: "bg-flame-500 text-white shadow-[0_6px_14px_-6px_rgb(241_90_36/0.6)]",
  danger: "bg-coral-100 text-coral-800",
  soft: "bg-leaf-100 text-brand-700",
};

export function Button({ children, variant = "primary", loading, className = "", block = true, ...props }) {
  return (
    <button
      type="button"
      {...props}
      onClick={(e) => {
        tap();
        props.onClick?.(e);
      }}
      disabled={props.disabled || loading}
      className={`app-pressable inline-flex h-14 items-center justify-center gap-2.5 rounded-2xl px-5 text-[1.05rem] font-bold disabled:opacity-50 ${
        block ? "w-full" : ""
      } ${VARIANTS[variant] || VARIANTS.primary} ${className}`}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
      {children}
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
        <Icon className="size-6" aria-hidden="true" />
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
            className="app-pressable p-1"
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
    <div className="flex rounded-2xl bg-ink-900/[0.06] p-1 @xl:max-w-md" role="tablist">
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
  if (!open || typeof document === "undefined") return null;
  // Portail : un parent animé (transform) piégerait sinon le voile « fixed ».
  return createPortal(
    <div className="app-ui fixed inset-0 z-50 flex flex-col justify-end lg:items-center lg:justify-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-ink-900/40" onClick={onClose} aria-label="Fermer" />
      <div className="app-sheet-in pb-safe relative max-h-[88vh] overflow-y-auto rounded-t-[2rem] bg-[#f7f9f6] px-5 pt-3 lg:w-full lg:max-w-lg lg:rounded-[1.6rem] lg:px-7 lg:pt-6">
        <span className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-ink-900/15 lg:hidden" aria-hidden="true" />
        {title && <h2 className="mb-4 text-xl font-extrabold">{title}</h2>}
        {children}
        <div className="h-4" />
      </div>
    </div>,
    document.body,
  );
}
