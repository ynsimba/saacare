import "./globals.css";
import Providers from "./providers";

export const metadata = {
  title: "SaaCare",
  description: "Commandez des professionnels vérifiés à Kinshasa, suivez vos missions et vos paiements.",
  applicationName: "SaaCare",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icone-192.png", apple: "/icone-512.png" },
  appleWebApp: { capable: true, title: "SaaCare", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#063b2e",
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr">
      <body className="min-h-dvh font-sans">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
