"use client";

import { useCallback, useEffect, useState } from "react";
import { Link, Outlet, useLocation } from "@/lib/router";
import { motion } from "motion/react";
import {
  Navigation,
  LogOut,
  LayoutGrid,
  ChevronRight,
} from "lucide-react";
import { homeForRole, useAuth } from "../../lib/auth";
import ClientProfileShell from "./ClientProfileShell";
import PrestataireProfileShell from "./PrestataireProfileShell";
import AdminAppShell from "@/app-ui/components/AdminAppShell";
import DeskSidebar, { DeskFrame } from "./DeskSidebar";
import { ProviderTripTrackingProvider } from "../tracking/ProviderTripTracking";
import MissionOfferModal from "../tracking/MissionOfferModal";
import { CLIENT_NAV, PRESTATAIRE_NAV, SpaceNav } from "./SpaceNav";
import AppTabBar, { isTabActive } from "./AppTabBar";
import BottomSheet from "../ui/BottomSheet";
import { springs, useIsCoarsePointer, useIsReducedMotion } from "../../lib/motion";

export { CLIENT_NAV, PRESTATAIRE_NAV, SpaceNav };


/** Onglets prioritaires de la barre basse ; le reste passe dans « Plus ». */
const CLIENT_TABS = ["/client/dashboard", "/client/reservations", "/client/messages", "/client/paiements", "/client/profil"];
const PRESTATAIRE_TABS = ["/prestataire/dashboard", "/prestataire/missions", "/prestataire/planning", "/prestataire/gains"];

/** Barre d'onglets façon application pour les espaces client et prestataire (< lg). */
function SpaceTabBar({ links, primaryPaths, onLogout }) {
  const { pathname } = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const closeMore = useCallback(() => setMoreOpen(false), []);

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  const byPath = new Map(links.map((l) => [l.to, l]));
  const primary = primaryPaths.map((to) => byPath.get(to)).filter(Boolean);
  const more = links.filter((l) => !primaryPaths.includes(l.to));
  const moreActive = more.some((l) => isTabActive(pathname, l));

  const items = more.length
    ? [
        ...primary,
        {
          key: "more",
          label: "Plus de sections",
          short: "Plus",
          icon: LayoutGrid,
          onClick: () => setMoreOpen(true),
          active: moreOpen || moreActive,
          expanded: moreOpen,
        },
      ]
    : primary;

  return (
    <>
      <AppTabBar items={items} label="Navigation de l’espace" className="lg:hidden" />
      {more.length > 0 && (
        <BottomSheet
          open={moreOpen}
          onClose={closeMore}
          title="Plus"
          footer={
            <button
              type="button"
              onClick={onLogout}
              className="tap flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-ink-900/5 text-sm font-semibold text-ink-900/75"
            >
              <LogOut className="size-4" aria-hidden="true" />
              Déconnexion
            </button>
          }
        >
          <motion.ul
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05, delayChildren: 0.06 } } }}
          >
            {more.map(({ to, label, icon: Icon, end }) => {
              const active = isTabActive(pathname, { to, end });
              return (
                <motion.li
                  key={to}
                  variants={{ hidden: { opacity: 0, scale: 0.94 }, show: { opacity: 1, scale: 1, transition: springs.gentle } }}
                >
                  <Link
                    to={to}
                    aria-current={active ? "page" : undefined}
                    className={`tap flex min-h-24 flex-col justify-between gap-3 rounded-2xl border p-3.5 ${
                      active ? "border-teal-600/30 bg-teal-50 text-teal-700" : "border-ink-900/6 bg-paper-100 text-ink-900"
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <Icon className="size-5" aria-hidden="true" />
                      <ChevronRight className="size-4 opacity-30" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold leading-tight">{label}</span>
                  </Link>
                </motion.li>
              );
            })}
          </motion.ul>
        </BottomSheet>
      )}
    </>
  );
}

/** Transition d'écran légère (sans flou sur tactile pour rester à 60 i/s). */
function ScreenTransition({ children }) {
  const { pathname } = useLocation();
  const reduced = useIsReducedMotion();
  const coarse = useIsCoarsePointer();
  if (reduced) return children;
  return (
    <motion.div
      key={pathname}
      initial={{ opacity: 0, y: coarse ? 10 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={springs.gentle}
    >
      {children}
    </motion.div>
  );
}

function navForUser(user) {
  if (user?.role === "prestataire") {
    return PRESTATAIRE_NAV;
  }
  return CLIENT_NAV;
}

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const links = navForUser(user);
  const isClient = user?.role === "client";
  const isPrestataire = user?.role === "prestataire";
  const useProfileShell = isClient || isPrestataire;

  // Back-office : design de l'application mobile (barre latérale + en-têtes verts).
  if (user?.role === "admin") {
    return (
      <AdminAppShell>
        <Outlet />
      </AdminAppShell>
    );
  }

  const deskItems = links.map(({ to, label, icon, end }) => ({
    href: to,
    label,
    icon,
    exact: end,
    section: isPrestataire ? "Espace prestataire" : "Espace client",
  }));

  return (
    <div className="desk-theme min-h-dvh">
      {/* Bureau : barre latérale flottante (thème de l'application) ; le bandeau reste sur mobile. */}
      <DeskSidebar
        items={deskItems}
        user={{ fullName: user?.fullName, email: user?.email }}
        onSignOut={logout}
        homeHref={homeForRole(user?.role)}
      />
      <DeskFrame>
      <header className="sticky top-0 z-40 px-3 pt-[calc(env(safe-area-inset-top)+0.5rem)] sm:px-5 sm:pt-[calc(env(safe-area-inset-top)+0.75rem)] lg:hidden">
        <div className="glass-capsule mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 rounded-full pl-4 pr-2 sm:h-16 sm:pl-6">
          <Link to={homeForRole(user?.role)} className="flex items-center gap-2.5">
            <img src="/logo.png" alt="SaaCare" width={1400} height={322} className="h-8 w-auto sm:h-9" />
            <span className="hidden rounded-full bg-teal-50 px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-wide text-teal-700 sm:inline">
              Espace
            </span>
          </Link>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={logout}
              className="tap inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium text-ink-900/65 transition-colors hover:bg-ink-900/5 hover:text-ink-900"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      {useProfileShell ? (
        <div className="mx-auto max-w-6xl px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-8 lg:max-w-none lg:px-8 lg:pb-10 lg:pt-6 xl:px-10">
          {isClient ? <ClientProfileShell /> : <PrestataireProfileShell />}
          <main className="mt-6 min-w-0">
            {isPrestataire ? (
              <ProviderTripTrackingProvider>
                <MissionOfferModal />
                <ScreenTransition>
                  <Outlet />
                </ScreenTransition>
              </ProviderTripTrackingProvider>
            ) : (
              <ScreenTransition>
                <Outlet />
              </ScreenTransition>
            )}
          </main>
          <SpaceTabBar
            links={links}
            primaryPaths={isClient ? CLIENT_TABS : PRESTATAIRE_TABS}
            onLogout={logout}
          />
        </div>
      ) : (
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-6 lg:max-w-none lg:px-8 xl:px-10">
          <aside className="min-w-0 lg:hidden">
            <SpaceNav links={links} />
          </aside>
          <main className="min-w-0">
            <Outlet />
          </main>
        </div>
      )}
      </DeskFrame>
    </div>
  );
}
