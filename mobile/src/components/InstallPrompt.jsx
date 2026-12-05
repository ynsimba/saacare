"use client";

import { useEffect, useState } from "react";
import { Download, Plus, Share, X } from "lucide-react";
import { isNative } from "@/lib/native";

/*
 * Installation de l'app web (PWA), demandée depuis le site vitrine (lien « ?installer=1 »).
 * Le navigateur n'autorise l'installation que depuis l'app elle-même : ce panneau prend le relais.
 * Chrome / Android / Edge : bouton « Installer » (événement beforeinstallprompt).
 * iPhone / iPad (Safari) : pas d'API d'installation, on montre le geste « Partager > Sur l'écran d'accueil ».
 */

const FLAG = "saacare_install_requested";

const standalone = () =>
  window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export default function InstallPrompt() {
  const [open, setOpen] = useState(false);
  const [deferred, setDeferred] = useState(null);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    if (isNative() || standalone()) return undefined;
    // La demande survit à la redirection d'accueil (/ → /bienvenue ou /login).
    const params = new URLSearchParams(window.location.search);
    if (params.has("installer")) sessionStorage.setItem(FLAG, "1");
    const wanted = sessionStorage.getItem(FLAG) === "1";
    setIos(isIOS());
    if (wanted) setOpen(true);

    const onPrompt = (e) => {
      e.preventDefault();
      setDeferred(e);
    };
    const onInstalled = () => {
      sessionStorage.removeItem(FLAG);
      setOpen(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const close = () => {
    sessionStorage.removeItem(FLAG);
    setOpen(false);
  };

  const install = async () => {
    if (!deferred) return;
    deferred.prompt();
    const choice = await deferred.userChoice.catch(() => null);
    setDeferred(null);
    if (choice?.outcome === "accepted") close();
  };

  if (!open) return null;

  return (
    <div className="pb-safe fixed inset-x-0 bottom-0 z-[70] px-3 lg:bottom-6 lg:left-auto lg:right-6 lg:w-[24rem] lg:px-0" role="dialog" aria-label="Installer l’application SaaCare">
      <div className="sheet-in rounded-[1.6rem] bg-white p-5 shadow-[0_24px_60px_-20px_rgb(19_32_27/0.45)] ring-1 ring-ink-900/[0.06]">
        <div className="flex items-start gap-3">
          <img src="/icone-192.png" alt="" className="size-12 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1">
            <p className="text-[1.05rem] font-bold text-brand-900">Installer SaaCare</p>
            <p className="mt-0.5 text-[0.86rem] leading-snug text-ink-600">Ouvrez l’app depuis votre écran d’accueil, comme une application.</p>
          </div>
          <button type="button" onClick={close} className="grid size-9 shrink-0 place-items-center rounded-xl text-ink-600 hover:bg-paper" aria-label="Fermer">
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {deferred ? (
          <button type="button" onClick={install} className="btn-primary mt-4 flex h-12 w-full items-center justify-center gap-2 rounded-full text-[0.95rem] font-semibold text-white">
            <Download className="size-4" aria-hidden="true" />
            Installer
          </button>
        ) : ios ? (
          <ol className="mt-4 flex flex-col gap-2 rounded-xl bg-paper p-3.5 text-[0.88rem] text-ink-900">
            <li className="flex items-center gap-2">
              <Share className="size-4 shrink-0 text-brand-700" aria-hidden="true" />
              Touchez le bouton Partager de Safari.
            </li>
            <li className="flex items-center gap-2">
              <Plus className="size-4 shrink-0 text-brand-700" aria-hidden="true" />
              Choisissez « Sur l’écran d’accueil », puis « Ajouter ».
            </li>
          </ol>
        ) : (
          <p className="mt-4 rounded-xl bg-paper p-3.5 text-[0.88rem] text-ink-900">
            Ouvrez le menu de votre navigateur et choisissez « Installer l’application » ou « Ajouter à l’écran d’accueil ».
          </p>
        )}
      </div>
    </div>
  );
}
