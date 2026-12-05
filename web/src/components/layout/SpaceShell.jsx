"use client";

import ProtectedRoute from "../auth/ProtectedRoute";
import DashboardLayout from "./DashboardLayout";
import ScrollToTop from "./ScrollToTop";
import SkipLink from "./SkipLink";
import { OutletProvider } from "@/lib/router";

/**
 * Cadre des espaces connectés (client, prestataire, admin) : contrôle de
 * session et de rôle, puis mise en page de l'espace autour de la page courante.
 */
export default function SpaceShell({ roles, children }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#f7f9f6] lg:bg-[#eef1ec]">
      <SkipLink />
      <ScrollToTop />
      <div id="main-content" className="flex-1">
        <ProtectedRoute roles={roles}>
          <OutletProvider content={children}>
            <DashboardLayout />
          </OutletProvider>
        </ProtectedRoute>
      </div>
    </div>
  );
}
