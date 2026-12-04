"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Briefcase,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogOut,
  Plus,
  ShieldCheck,
  Star,
  UserRound,
  Wallet,
} from "lucide-react";
import { tap } from "@/lib/native";
import { initials } from "@/lib/format";
import { useSession } from "@/lib/session";

const NAV = {
  client: [
    { href: "/client/", label: "Accueil", icon: Home, exact: true },
    { href: "/client/commandes/", label: "Commandes", icon: ClipboardList, prefixes: ["/client/commande/"] },
    { href: "/client/commander/", label: "Commander", icon: Plus, primary: true },
    { href: "/notifications/", label: "Alertes", icon: Bell, alerts: true },
    { href: "/profil/", label: "Profil", icon: UserRound },
  ],
  prestataire: [
    { href: "/pro/", label: "Accueil", icon: Home, exact: true },
    { href: "/pro/missions/", label: "Missions", icon: Briefcase, prefixes: ["/pro/mission/"] },
    { href: "/pro/gains/", label: "Gains", icon: Wallet },
    { href: "/notifications/", label: "Alertes", icon: Bell, alerts: true },
    { href: "/profil/", label: "Profil", icon: UserRound },
  ],
  admin: [
    { href: "/admin/", label: "Accueil", icon: LayoutDashboard, exact: true },
    { href: "/admin/commandes/", label: "Commandes", icon: ClipboardList, prefixes: ["/admin/commande/"] },
    { href: "/admin/prestataires/", label: "Validation", icon: ShieldCheck, prefixes: ["/admin/prestataire/"] },
    { href: "/admin/versements/", label: "Versements", icon: Wallet },
    { href: "/admin/avis/", label: "Avis", icon: Star, desktopOnly: true },
    { href: "/notifications/", label: "Alertes", icon: Bell, alerts: true },
    { href: "/profil/", label: "Profil", icon: UserRound, desktopOnly: true },
  ],
};

const ROLE_LABEL = { client: "Espace client", prestataire: "Espace prestataire", admin: "Administration" };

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

/** Barre d'onglets mobile : fond blanc arrondi, onglet actif en pastille vert pâle. */
function BottomTabs({ items, badge }) {
  const isActive = useActive();
  const mobile = items.filter((i) => !i.desktopOnly);
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 rounded-t-[1.75rem] bg-white px-3 pt-2.5 shadow-float lg:hidden" aria-label="Navigation principale">
      <ul className="mx-auto flex max-w-lg items-center justify-between">
        {mobile.map((item) => {
          const { href, label, icon: Icon, primary, alerts } = item;
          const active = isActive(item);
          if (primary) {
            return (
              <li key={href}>
                <Link href={href} onClick={() => tap("MEDIUM")} className="pressable -mt-7 flex flex-col items-center gap-1" aria-label={label}>
                  <span className="btn-primary grid size-14 place-items-center rounded-[1.2rem] text-white ring-4 ring-white">
                    <Icon className="size-6" strokeWidth={2.4} aria-hidden="true" />
                  </span>
                  <span className="text-[0.72rem] font-semibold text-ink-600">{label}</span>
                </Link>
              </li>
            );
          }
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={() => tap()}
                aria-current={active ? "page" : undefined}
                className={`pressable relative flex min-w-[4.25rem] flex-col items-center gap-1 rounded-2xl px-3 py-2 transition-colors ${
                  active ? "bg-leaf-100 text-brand-700" : "text-ink-600"
                }`}
              >
                <Icon className="size-6" strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                <span className={`text-[0.72rem] ${active ? "font-bold" : "font-semibold"}`}>{label}</span>
                {alerts && <Count value={badge} className="absolute right-2.5 top-1" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Barre latérale desktop : logo, navigation, carte utilisateur. */
function Sidebar({ role, items, badge }) {
  const isActive = useActive();
  const { user, signOut } = useSession();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-ink-900/[0.06] bg-white px-5 py-6 lg:flex" aria-label="Navigation principale">
      <Link href={items[0].href} className="flex items-center gap-3 px-2">
        <span className="hero-bg grid size-11 place-items-center rounded-2xl">
          <img src="/icone-192.png" alt="" className="size-7 rounded-lg bg-white p-0.5" />
        </span>
        <span>
          <span className="block text-xl font-extrabold tracking-tight text-brand-800">SaaCare</span>
          <span className="block text-xs font-semibold text-ink-600">{ROLE_LABEL[role]}</span>
        </span>
      </Link>

      <ul className="mt-9 flex flex-col gap-1.5">
        {items.map((item) => {
          const { href, label, icon: Icon, alerts, primary } = item;
          const active = isActive(item);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3.5 rounded-2xl px-4 py-3 text-[0.98rem] transition-colors ${
                  active ? "bg-leaf-100 font-bold text-brand-700" : primary ? "font-bold text-brand-700 hover:bg-leaf-50" : "font-semibold text-ink-600 hover:bg-paper"
                }`}
              >
                <Icon className="size-5" strokeWidth={active ? 2.3 : 1.9} aria-hidden="true" />
                <span className="flex-1">{label}</span>
                {alerts && <Count value={badge} />}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex items-center gap-3 rounded-2xl bg-paper p-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-leaf-500/70 bg-brand-950 text-sm font-bold text-white">
          {initials(user?.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{user?.fullName}</p>
          <p className="truncate text-xs text-ink-600">{user?.email}</p>
        </div>
        <button
          type="button"
          onClick={() => signOut()}
          className="grid size-9 place-items-center rounded-xl text-ink-600 hover:bg-white hover:text-coral-800"
          aria-label="Se déconnecter"
          title="Se déconnecter"
        >
          <LogOut className="size-4" aria-hidden="true" />
        </button>
      </div>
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
