"use client";

import { usePathname } from "next/navigation";
import Navbar from "./Navbar";
import Footer from "./Footer";
import SkipLink from "./SkipLink";
import ScrollToTop from "./ScrollToTop";
import PageTransition from "./PageTransition";
import BackToTop from "./BackToTop";
import MobileCallBar from "./MobileCallBar";
import SupportCTA from "./SupportCTA";

/** Cadre du site public : navigation, transitions de page, pied de page. */
export default function SiteShell({ children }) {
  const pathname = usePathname();
  return (
    <div className="flex min-h-dvh flex-col bg-paper-100">
      <SkipLink />
      <Navbar />
      <BackToTop />
      <SupportCTA />
      <ScrollToTop />
      <main id="main-content" className="site-main flex-1 pt-[calc(4rem+env(safe-area-inset-top))] sm:pt-20">
        <PageTransition key={pathname}>{children}</PageTransition>
      </main>
      <Footer />
      <MobileCallBar />
    </div>
  );
}
