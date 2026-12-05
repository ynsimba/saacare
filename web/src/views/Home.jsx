"use client";

import Seo, { SITE } from "../lib/Seo";
import ImmersiveHero from "../components/home/ImmersiveHero";
import ServicesRail from "../components/home/ServicesRail";
import TrustDossier from "../components/home/TrustDossier";
import { Audiences, FinalCta, HowSteps, Proof } from "../components/home/Story";
import HomeFaq from "../components/sections/HomeFaq";
import { homeFaq } from "../data/content";

/**
 * Accueil (cahier des charges §2.2.1) : promesse, recherche rapide, sept pôles,
 * protocole en sept étapes, preuves, parcours, témoignages, entreprises,
 * recrutement, questions fréquentes et double appel à l'action.
 */
export default function Home() {
  return (
    <>
      <Seo
        description="Nounou, accompagnante Walé, aide-ménagère, artisan ou chauffeur : des agents vérifiés en 7 étapes, formés et assurés à Kinshasa. Recherche sans inscription."
        path="/"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "SaaCare",
            url: `${SITE}/`,
            inLanguage: "fr-CD",
            potentialAction: {
              "@type": "SearchAction",
              target: { "@type": "EntryPoint", urlTemplate: `${SITE}/prestataires?service={search_term_string}` },
              "query-input": "required name=search_term_string",
            },
          },
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: homeFaq.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          },
        ]}
      />
      {/* Récit : on découvre des intervenants au travail, on choisit un service, on suit la vérification,
          puis la demande, les preuves, les autres publics et l'appel final. */}
      <ImmersiveHero />
      <ServicesRail />
      <TrustDossier />
      <HowSteps />
      <Proof />
      <Audiences />
      <HomeFaq />
      <FinalCta />
    </>
  );
}
