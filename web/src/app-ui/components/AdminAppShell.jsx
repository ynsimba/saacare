"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardCheck, History, LayoutDashboard, LogOut, Receipt, UserCog, Users } from "lucide-react";
import { tap } from "@/app-ui/lib/native";
import { useSession } from "@/app-ui/lib/session";
import { useAccess } from "@/app-ui/lib/access";
import DeskSidebar, { DeskFrame } from "@/components/layout/DeskSidebar";

/*
 * Navigation du back-office web, reprise de l'application mobile (mobile/src/components/TabBar.jsx) :
 * onglets en bas sur mobile, barre latérale blanche sur grand écran.
 */


function useActive() {
  const pathname = usePathname() || "/";
  return ({ href, exact, match }) => (match ? match(pathname) : exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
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
          const { href, label, icon: Icon, primary, alerts, action } = item;
          if (action) {
            return (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => {
                    tap();
                    action();
                  }}
                  className="app-pressable relative flex min-w-[4.25rem] flex-col items-center gap-1 rounded-2xl px-3 py-2 text-ink-600"
                >
                  <Icon className="size-6" strokeWidth={1.8} aria-hidden="true" />
                  <span className="text-[0.72rem] font-semibold">{label}</span>
                </button>
              </li>
            );
          }
          const active = isActive(item);
          if (primary) {
            return (
              <li key={href}>
                <Link href={href} onClick={() => tap("MEDIUM")} className="app-pressable -mt-7 flex flex-col items-center gap-1" aria-label={label}>
                  <span className="app-btn-primary grid size-14 place-items-center rounded-[1.2rem] text-white ring-4 ring-white">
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
                className={`app-pressable relative flex min-w-[4.25rem] flex-col items-center gap-1 rounded-2xl px-3 py-2 transition-colors ${
                  active ? "bg-leaf-100 text-brand-700" : "text-ink-600"
                }`}
              >
                <Icon className="size-6" strokeWidth={active ? 2.3 : 1.8} aria-hidden="true" />
                <span className={`text-[0.72rem] ${active ? "font-bold" : "font-semibold"}`}>{item.short || label}</span>
                {alerts && <Count value={badge} className="absolute right-2.5 top-1" />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Cadre du back-office : contenu décalé de la barre latérale (desktop), onglets en bas (mobile). */
export default function AdminAppShell({ children }) {
  const { user, signOut } = useSession();
  const { can } = useAccess();
  // Menu composé selon les profils de l'agent (le serveur vérifie chaque action).
  const items = [
    { href: "/admin", label: "Tableau de bord", short: "Accueil", icon: LayoutDashboard, exact: true, section: "Opérations" },
    ...(can("requests.view", "planning.view") ? [{ href: "/admin/commandes", label: "Commandes", icon: Receipt, section: "Opérations" }] : []),
    ...(can("recruitment.view") ? [{ href: "/admin/recrutement", label: "Recrutement", icon: ClipboardCheck, section: "Opérations" }] : []),
    ...(can("providers.view", "recruitment.view")
      ? [{ href: "/admin/prestataires", label: "Prestataires", icon: Users, section: "Opérations" }]
      : []),
    ...(user?.isSuperAdmin ? [{ href: "/admin/utilisateurs", label: "Équipe", icon: UserCog, section: "Gestion" }] : []),
    ...(can("audit.view") ? [{ href: "/admin/journal", label: "Journal", icon: History, desktopOnly: true, section: "Gestion" }] : []),
    { label: "Quitter", icon: LogOut, action: signOut },
  ];
  return (
    <div className="app-ui min-h-dvh">
      {/* Bureau : contenu dans un panneau flottant, à droite de la barre latérale (thème de l'application). */}
      <DeskFrame>{children}</DeskFrame>
      <BottomTabs items={items} badge={0} />
      <DeskSidebar items={items.filter((i) => i.href)} user={user} onSignOut={signOut} homeHref="/admin" />
    </div>
  );
}
