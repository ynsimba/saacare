"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, PanelLeft } from "lucide-react";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";

/*
 * Barre latérale des espaces connectés du site, reprise de l'application (mobile/src/components/TabBar.jsx) :
 * panneau flottant clair, sections, élément actif en vert pâle, repliable en colonne d'icônes.
 * La largeur réservée au contenu est publiée dans --sidebar-space (voir DeskFrame).
 */

const KEY = "saacare_sidebar_collapsed";
const SPACE = { open: "18rem", collapsed: "6.5rem" };

const initialsOf = (name = "") =>
  String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("") || "S";

function useCollapsed() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(KEY) === "1");
    } catch {
      /* stockage indisponible */
    }
  }, []);
  useEffect(() => {
    document.documentElement.style.setProperty("--sidebar-space", collapsed ? SPACE.collapsed : SPACE.open);
  }, [collapsed]);
  const toggle = () =>
    setCollapsed((v) => {
      try {
        localStorage.setItem(KEY, v ? "0" : "1");
      } catch {
        /* stockage indisponible */
      }
      return !v;
    });
  return [collapsed, toggle];
}

function Count({ value }) {
  if (!value) return null;
  return <span className="grid min-w-5 place-items-center rounded-full bg-flame-500 px-1 text-[0.65rem] font-bold leading-5 text-white">{value > 9 ? "9+" : value}</span>;
}

/**
 * items : [{ href, label, icon, section?, exact?, badge?, primary? }]
 * user : { fullName, email, photo? } ; onSignOut : déconnexion.
 */
export default function DeskSidebar({ items, user, onSignOut, homeHref }) {
  const pathname = usePathname() || "/";
  const [collapsed, toggle] = useCollapsed();
  const isActive = ({ href, exact }) => (exact ? pathname === href || pathname === `${href}/` : pathname === href || pathname.startsWith(`${href}/`));
  const toggleLabel = collapsed ? "Déplier le menu" : "Réduire le menu";
  const avatar = user?.photo ? (
    <img src={user.photo} alt="" className="size-7 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#eef2ef] text-[0.65rem] font-bold text-brand-800">{initialsOf(user?.fullName)}</span>
  );

  return (
    <aside
      className={`fixed bottom-4 left-4 top-4 z-30 hidden flex-col rounded-[1.6rem] bg-[#f7f9f6] shadow-[0_1px_2px_rgb(19_32_27/0.04),0_12px_32px_-18px_rgb(19_32_27/0.25)] ring-1 ring-ink-900/[0.05] transition-[width,padding] duration-300 lg:flex ${
        collapsed ? "w-[4.5rem] px-2.5 py-4" : "w-64 p-4"
      }`}
      aria-label="Navigation principale"
    >
      <div className={`flex items-center ${collapsed ? "flex-col gap-3" : "justify-between gap-2"}`}>
        <Link href={homeHref || items[0]?.href || "/"} className={`flex items-center gap-2 pt-1 ${collapsed ? "" : "px-2"}`} aria-label="SaaCare, accueil de l’espace">
          <img src="/logo-mark.png" alt="" className="h-6 w-auto" />
          {!collapsed && <span className="text-[1.2rem] font-extrabold tracking-tight text-brand-800">SaaCare</span>}
        </Link>
        <button
          type="button"
          onClick={toggle}
          aria-label={toggleLabel}
          aria-expanded={!collapsed}
          title={toggleLabel}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-600 transition-colors hover:bg-white hover:text-ink-900"
        >
          <PanelLeft className="size-[1.1rem]" aria-hidden="true" />
        </button>
      </div>

      <ul className={`${collapsed ? "mt-10" : "mt-16"} flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden`}>
        {items.map((item, i) => {
          const { href, label, icon: Icon, section, badge, primary } = item;
          const active = isActive(item);
          const heading = section && section !== items[i - 1]?.section;
          return (
            <li key={href}>
              {heading &&
                (collapsed ? (
                  i ? <hr className="mx-3 my-3 border-ink-900/[0.08]" /> : null
                ) : (
                  <p className={`px-3 pb-1 text-[0.7rem] font-semibold text-ink-600/70 ${i ? "mt-4" : ""}`}>{section}</p>
                ))}
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                aria-label={collapsed ? label : undefined}
                title={collapsed ? label : undefined}
                className={`flex items-center rounded-xl py-2 text-[0.86rem] transition-colors ${collapsed ? "justify-center" : "gap-2.5 px-3"} ${
                  active ? "bg-leaf-100 font-semibold text-brand-800" : primary ? "font-semibold text-brand-700 hover:bg-white" : "font-medium text-ink-600 hover:bg-white hover:text-ink-900"
                }`}
              >
                <span className={`relative grid size-7 shrink-0 place-items-center rounded-lg ${active ? "app-hero-bg text-white" : "bg-white text-ink-600 ring-1 ring-ink-900/[0.06]"}`}>
                  <Icon className="size-[0.95rem]" strokeWidth={active ? 2.3 : 2} aria-hidden="true" />
                  {collapsed && badge > 0 && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-flame-500 ring-2 ring-[#f7f9f6]" aria-hidden="true" />}
                </span>
                {!collapsed && <span className="flex-1 truncate">{label}</span>}
                {!collapsed && <Count value={badge} />}
              </Link>
            </li>
          );
        })}
      </ul>

      {collapsed ? (
        <div className="mt-3 flex flex-col items-center gap-2 rounded-2xl bg-white py-3 ring-1 ring-ink-900/[0.05]">
          <span title={user?.fullName}>{avatar}</span>
          <button type="button" onClick={onSignOut} aria-label="Déconnexion" title="Déconnexion" className="grid size-9 place-items-center rounded-lg bg-coral-100 text-coral-800 transition-colors hover:bg-coral-100/70">
            <LogOut className="size-4" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5 rounded-2xl bg-white p-3 ring-1 ring-ink-900/[0.05]">
          <p className="flex items-center gap-2 px-1 text-[0.82rem] font-semibold text-ink-900">
            {avatar}
            <span className="min-w-0">
              <span className="block truncate">{user?.fullName}</span>
              {user?.email && <span className="block truncate text-[0.72rem] font-normal text-ink-600">{user.email}</span>}
            </span>
          </p>
          <button
            type="button"
            onClick={onSignOut}
            className="flex h-9 items-center justify-center gap-2 rounded-lg bg-coral-100 text-[0.82rem] font-semibold text-coral-800 transition-colors hover:bg-coral-100/70"
          >
            Déconnexion
            <LogOut className="size-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </aside>
  );
}

/** Contenu à droite de la barre latérale, dans un panneau flottant arrondi (bureau). */
export function DeskFrame({ children, className = "" }) {
  return (
    <div className="lg:py-4 lg:pl-[var(--sidebar-space,18rem)] lg:pr-4 lg:transition-[padding] lg:duration-300">
      <div className={`desk-panel ${className}`}>{children}</div>
    </div>
  );
}
