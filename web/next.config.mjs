import "./load-env.mjs";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

// Racine de l'application (web/ a ses propres node_modules) : sans cela, Next remonte jusqu'au
// dépôt git et imbrique le serveur autonome dans des sous-dossiers.
const appRoot = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)" },
];

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Serveur Node autonome : `node .next/standalone/server.js` (Hostinger, VPS, Docker).
  output: "standalone",
  outputFileTracingRoot: appRoot,
  turbopack: { root: appRoot },
  // Le client Prisma généré et le pilote Postgres (pg) restent côté serveur, non bundlés.
  serverExternalPackages: ["@prisma/adapter-pg", "pg"],
  images: { unoptimized: true },
  experimental: {
    // Hébergement mutualisé (CloudLinux) : les connexions TCP locales sont bloquées, ce qui
    // empêche Turbopack d'exécuter PostCSS dans des processus enfants. On utilise des threads.
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  async redirects() {
    return [
      // Adresse unique : www.saacare.com. L'ancien sous-domaine renvoie vers www (sauf l'API, pour les clients déjà installés).
      {
        source: "/:path((?!api(?:/|$)).*)",
        has: [{ type: "host", value: "app.saacare.com" }],
        destination: "https://www.saacare.com/:path",
        permanent: true,
      },
      { source: "/connexion", destination: "/login", permanent: true },
      { source: "/devenir-prestataire/postuler", destination: "/inscription/prestataire", permanent: true },
      { source: "/faq", destination: "/aide", permanent: true },
      { source: "/cgv", destination: "/cgu", permanent: true },
      { source: "/domaines/home-service", destination: "/solutions/home", permanent: true },
      { source: "/domaines/walet", destination: "/solutions/wale", permanent: true },
      { source: "/domaines/:slug", destination: "/solutions/:slug", permanent: true },
      { source: "/client", destination: "/client/dashboard", permanent: false },
      { source: "/prestataire", destination: "/prestataire/dashboard", permanent: false },
      { source: "/admin", destination: "/admin/dashboard", permanent: false },
      { source: "/espace-client", destination: "/client/dashboard", permanent: false },
      { source: "/espace-prestataire", destination: "/prestataire/dashboard", permanent: false },
      { source: "/espace/profil", destination: "/client/profil", permanent: false },
      { source: "/espace", destination: "/client/dashboard", permanent: false },
    ];
  },
};

export default nextConfig;
