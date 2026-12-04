// Polices de la charte, auto-hébergées, sous-ensemble latin uniquement :
// Urbanist / Montserrat pour les titres, Poppins pour le texte et l'interface.
import "@fontsource/urbanist/latin-600.css";
import "@fontsource/urbanist/latin-700.css";
import "@fontsource/urbanist/latin-800.css";
import "@fontsource/montserrat/latin-600.css";
import "@fontsource/montserrat/latin-700.css";
import "@fontsource/montserrat/latin-800.css";
import "@fontsource/poppins/latin-400.css";
import "@fontsource/poppins/latin-500.css";
import "@fontsource/poppins/latin-600.css";
import "@fontsource/poppins/latin-700.css";
import "../index.css";

import Providers from "./providers";

export const metadata = {
  metadataBase: new URL("https://www.saacare.com"),
  applicationName: "SaaCare",
  authors: [{ name: "SaaCare" }],
  manifest: "/site.webmanifest",
  icons: {
    icon: [
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: true },
  other: { "geo.region": "CD-KN", "geo.placename": "Kinshasa" },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#01433D",
  colorScheme: "light",
};

const LOCAL_BUSINESS = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "SaaCare",
  slogan: "Des services qui vous accompagnent",
  url: "https://www.saacare.com/",
  logo: "https://www.saacare.com/icone-512.png",
  image: "https://www.saacare.com/og-image.png",
  description:
    "Service privé de placement et de mise à disposition d'agents de service à la personne vérifiés, formés et assurés en République Démocratique du Congo.",
  email: "hello@saacare.com",
  telephone: "+243816483538",
  address: {
    "@type": "PostalAddress",
    streetAddress: "Concession COTEX N° 63, Ave Colonel Mondjiba",
    addressLocality: "Kinshasa",
    addressCountry: "CD",
  },
  areaServed: { "@type": "City", name: "Kinshasa" },
  openingHours: "Mo-Sa 08:00-18:00",
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+243816483538",
    contactType: "customer service",
    availableLanguage: ["French", "Lingala", "English"],
    areaServed: "CD",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="fr-CD">
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LOCAL_BUSINESS) }} />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
