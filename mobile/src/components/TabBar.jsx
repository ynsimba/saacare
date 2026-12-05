"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Bell,
  Briefcase,
  ChartBar,
  GearSix,
  House,
  PlusCircle,
  Receipt,
  ShieldCheck,
  SidebarSimple,
  SignOut,
  SquaresFour,
  Star,
  UserCircle,
  UsersThree,
  Wallet,
} from "@phosphor-icons/react";
import { setNav, tap } from "@/lib/native";
import { initials } from "@/lib/format";
import { useSession } from "@/lib/session";
import { saveLang } from "@/lib/onboarding";

const NAV = {
  client: [
    { href: "/client/", label: "Accueil", icon: House, exact: true },
    { href: "/client/commandes/", label: "Commandes", icon: Receipt, prefixes: ["/client/commande/"] },
    { href: "/client/commander/", label: "Commander", icon: PlusCircle, primary: true, prefixes: ["/client/prestataire/", "/client/demande/"] },
    { href: "/notifications/", label: "Alertes", icon: Bell, alerts: true },
    { href: "/profil/", label: "Profil", icon: UserCircle },
  ],
  prestataire: [
    { href: "/pro/", label: "Accueil", icon: House, exact: true },
    { href: "/pro/missions/", label: "Missions", icon: Briefcase, prefixes: ["/pro/mission/"] },
    { href: "/pro/gains/", label: "Gains", icon: Wallet },
    { href: "/notifications/", label: "Alertes", icon: Bell, alerts: true },
    { href: "/profil/", label: "Profil", icon: UserCircle },
  ],
  admin: [
    { href: "/admin/", label: "Tableau de bord", short: "Accueil", icon: SquaresFour, exact: true, section: "Opérations" },
    { href: "/admin/commandes/", label: "Commandes", icon: Receipt, prefixes: ["/admin/commande/"], section: "Opérations" },
    { href: "/admin/prestataires/", label: "Prestataires", icon: ShieldCheck, prefixes: ["/admin/prestataire/"], section: "Opérations" },
    { href: "/admin/versements/", label: "Versements", icon: Wallet, section: "Opérations" },
    { href: "/admin/avis/", label: "Avis clients", icon: Star, desktopOnly: true, section: "Gestion" },
    { href: "/admin/statistiques/", label: "Statistiques", icon: ChartBar, desktopOnly: true, section: "Gestion" },
    { href: "/admin/utilisateurs/", label: "Utilisateurs", icon: UsersThree, desktopOnly: true, superAdminOnly: true, section: "Gestion" },
    { href: "/admin/parametres/", label: "Paramètres", icon: GearSix, desktopOnly: true, section: "Gestion" },
    { href: "/notifications/", label: "Alertes", icon: Bell, alerts: true, section: "Compte" },
    { href: "/profil/", label: "Profil", icon: UserCircle, desktopOnly: true, section: "Compte" },
  ],
};


function useActive() {
  const pathname = usePathname() || "/";
  const norm = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return ({ href, exact, prefixes = [] }) => (exact ? norm === href : norm.startsWith(href) || prefixes.some((p) => norm.startsWith(p)));
}

function Count({ value, className = "" }) {
  if (!value) return null;
  return (
    <span className={`grid min-w-5 place-items-center rounded-full bg-flame-500 px-1 text-[0.65rem] font-bold leading-5 text-white ${className}`}>
      {value > 9 ? "9+" : value}
    </span>
  );
}

/**
 * Barre d'onglets mobile : pilule flottante en verre dépoli. L'onglet actif s'étire
 * en pastille verte avec son libellé (icône pleine) ; les autres restent en icône bicolore.
 */
function BottomTabs({ items, badge }) {
  const isActive = useActive();
  const mobile = items.filter((i) => !i.desktopOnly).map((i) => (i.short ? { ...i, label: i.short } : i));
  return (
    <nav
      className="fixed inset-x-3 bottom-[calc(var(--safe-bottom)+0.75rem)] z-30 mx-auto max-w-md rounded-full bg-white/85 p-1.5 shadow-[0_18px_40px_-16px_rgb(4_44_34/0.45)] ring-1 ring-ink-900/[0.06] backdrop-blur-xl lg:hidden"
      aria-label="Navigation principale"
    >
      <ul className="flex items-center justify-between gap-1">
        {mobile.map((item) => {
          const { href, label, icon: Icon, alerts } = item;
          const active = isActive(item);
          return (
            <li
              key={href}
              className={`min-w-0 basis-0 transition-[flex-grow] duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${active ? "grow-[2.6]" : "grow"}`}
            >
              <Link
                href={href}
                onClick={() => {
                  tap();
                  setNav("tab");
                }}
                aria-current={active ? "page" : undefined}
                aria-label={label}
                title={label}
                className={`pressable relative flex h-12 w-full items-center justify-center gap-2 rounded-full px-2 transition-colors duration-300 ${
                  active ? "hero-bg text-white shadow-[0_10px_20px_-10px_rgb(15_107_78/0.9)]" : "text-ink-900/45 hover:text-brand-700"
                }`}
              >
                <span className={`relative shrink-0 ${active ? "tab-pop" : ""}`}>
                  <Icon size={24} weight={active ? "fill" : "duotone"} aria-hidden="true" />
                  {alerts && badge > 0 && (
                    <span className="absolute -right-1.5 -top-1 grid min-w-4 place-items-center rounded-full bg-flame-500 px-1 text-[0.6rem] font-bold leading-4 text-white ring-2 ring-white">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </span>
                <span
                  className={`truncate text-[0.8rem] font-semibold transition-all duration-300 ${active ? "max-w-24 opacity-100" : "max-w-0 opacity-0"}`}
                  aria-hidden="true"
                >
                  {label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const SIDEBAR_KEY = "saacare_sidebar_collapsed";
// Espace réservé à gauche du contenu : marge (1rem) + largeur de la barre + marge (1rem).
const SIDEBAR_SPACE = { open: "18rem", collapsed: "6.5rem" };

/** État replié de la barre latérale, mémorisé sur l'appareil et partagé avec la mise en page (Guard). */
function useCollapsed() {
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem(SIDEBAR_KEY) === "1");
    } catch {
      /* stockage indisponible */
    }
  }, []);
  useEffect(() => {
    document.documentElement.style.setProperty("--sidebar-space", collapsed ? SIDEBAR_SPACE.collapsed : SIDEBAR_SPACE.open);
  }, [collapsed]);
  const toggle = () =>
    setCollapsed((v) => {
      try {
        localStorage.setItem(SIDEBAR_KEY, v ? "0" : "1");
      } catch {
        /* stockage indisponible */
      }
      return !v;
    });
  return [collapsed, toggle];
}

/** Barre latérale desktop : logo, navigation, carte utilisateur. Repliable en colonne d'icônes. */
function Sidebar({ items, badge }) {
  const isActive = useActive();
  const { user, signOut } = useSession();
  const [collapsed, toggle] = useCollapsed();
  const toggleLabel = collapsed ? "Déplier le menu" : "Réduire le menu";
  const avatar = user?.providerProfile?.photo ? (
    <img src={user.providerProfile.photo} alt="" className="size-7 shrink-0 rounded-full object-cover" />
  ) : (
    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-paper text-[0.65rem] font-bold text-brand-800">{initials(user?.fullName)}</span>
  );

  return (
    <aside
      className={`fixed bottom-4 left-4 top-4 z-30 hidden flex-col rounded-[1.6rem] bg-[#f7f9f6] shadow-[0_1px_2px_rgb(19_32_27/0.04),0_12px_32px_-18px_rgb(19_32_27/0.25)] ring-1 ring-ink-900/[0.05] transition-[width,padding] duration-300 lg:flex ${
        collapsed ? "w-[4.5rem] px-2.5 py-4" : "w-64 p-4"
      }`}
      aria-label="Navigation principale"
    >
      {/* Logo et bouton de repli. */}
      <div className={`flex items-center ${collapsed ? "flex-col gap-3" : "justify-between gap-2"}`}>
        <Link href={items[0].href} className={`flex items-center gap-2 pt-1 ${collapsed ? "" : "px-2"}`} aria-label="SaaCare, accueil">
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
          <SidebarSimple size={18} weight={collapsed ? "fill" : "regular"} aria-hidden="true" />
        </button>
      </div>

      <ul className={`${collapsed ? "mt-10" : "mt-16"} flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden`}>
        {items
          .filter((i) => !i.superAdminOnly || user?.isSuperAdmin)
          .map((item, i, list) => {
            const { href, label, icon: Icon, alerts, primary, section } = item;
            const active = isActive(item);
            const heading = section && section !== list[i - 1]?.section;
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
                  className={`flex items-center rounded-xl py-2 text-[0.86rem] transition-colors ${collapsed ? "justify-center px-0" : "gap-2.5 px-3"} ${
                    active ? "bg-leaf-100 font-semibold text-brand-800" : primary ? "font-semibold text-brand-700 hover:bg-white" : "font-medium text-ink-600 hover:bg-white hover:text-ink-900"
                  }`}
                >
                  <span className={`relative grid size-7 shrink-0 place-items-center rounded-lg ${active ? "hero-shell text-white" : "bg-white text-ink-600 ring-1 ring-ink-900/[0.06]"}`}>
                    <Icon size={15} weight={active ? "fill" : "regular"} aria-hidden="true" />
                    {collapsed && alerts && badge > 0 && <span className="absolute -right-1 -top-1 size-2.5 rounded-full bg-flame-500 ring-2 ring-[#f7f9f6]" aria-hidden="true" />}
                  </span>
                  {!collapsed && <span className="flex-1">{label}</span>}
                  {!collapsed && alerts && <Count value={badge} />}
                </Link>
              </li>
            );
          })}
      </ul>

      {/* Pied : utilisateur, langue, déconnexion. Replié : avatar et bouton de déconnexion seuls. */}
      {collapsed ? (
        <div className="mt-3 flex flex-col items-center gap-2 rounded-2xl bg-white py-3 ring-1 ring-ink-900/[0.05]">
          <span title={user?.fullName}>{avatar}</span>
          <button
            type="button"
            onClick={() => signOut()}
            aria-label="Déconnexion"
            title="Déconnexion"
            className="grid size-9 place-items-center rounded-lg bg-coral-100 text-coral-800 transition-colors hover:bg-coral-100/70"
          >
            <SignOut size={15} weight="bold" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2.5 rounded-2xl bg-white p-3 ring-1 ring-ink-900/[0.05]">
          <p className="flex items-center gap-2 px-1 text-[0.82rem] font-semibold text-ink-900">
            {avatar}
            <span className="truncate">{user?.fullName}</span>
          </p>
          <label className="relative block">
            <span className="sr-only">Langue</span>
            <select
              defaultValue={typeof document !== "undefined" ? document.documentElement.lang || "fr" : "fr"}
              onChange={(e) => saveLang(e.target.value)}
              className="h-9 w-full appearance-none rounded-lg border border-ink-900/10 bg-white px-3 text-[0.82rem] font-medium text-ink-900 outline-none focus:border-brand-600"
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </label>
          <button
            type="button"
            onClick={() => signOut()}
            className="flex h-9 items-center justify-center gap-2 rounded-lg bg-coral-100 text-[0.82rem] font-semibold text-coral-800 transition-colors hover:bg-coral-100/70"
          >
            Déconnexion
            <SignOut size={14} weight="bold" aria-hidden="true" />
          </button>
        </div>
      )}
    </aside>
  );
}

/** Navigation de l'app : onglets en bas sur mobile, barre latérale sur grand écran. */
export default function TabBar({ role, badge = 0 }) {
  const items = NAV[role] || NAV.client;
  return (
    <>
      <BottomTabs items={items} badge={badge} />
      <Sidebar role={role} items={items} badge={badge} />
    </>
  );
}
