/** @type {import('next').NextConfig} */
const nextConfig = {
  // Export statique (dossier `out/`) embarqué dans l'application native par Capacitor.
  output: "export",
  // Chaque route devient `route/index.html` : résolution fiable dans la WebView.
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
