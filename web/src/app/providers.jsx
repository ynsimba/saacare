"use client";

import { MotionConfig } from "motion/react";
import { AuthProvider } from "@/lib/auth";
import { NavThemeProvider } from "@/lib/navTheme";

export default function Providers({ children }) {
  return (
    <AuthProvider>
      <NavThemeProvider>
        {/* Respecte « réduire les animations » du système pour toute animation motion. */}
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </NavThemeProvider>
    </AuthProvider>
  );
}
