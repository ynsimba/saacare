export const SITE = "https://www.saacare.com";
const DEFAULT_IMAGE = `${SITE}/og-image.png`;
const DEFAULT_TITLE = "SaaCare — Des services qui vous accompagnent · Kinshasa";

/**
 * Composant SEO par page : titre, description, canonical, Open Graph,
 * Twitter Card et données structurées JSON-LD optionnelles.
 * React 19 remonte automatiquement <title>, <meta> et <link> dans le <head>.
 */
export default function Seo({ title, description, path = "/", image = DEFAULT_IMAGE, jsonLd, noindex = false }) {
  const isHome = path === "/";
  const fullTitle = title ? (isHome ? DEFAULT_TITLE : `${title} · SaaCare`) : DEFAULT_TITLE;
  const url = `${SITE}${path === "/" ? "/" : path}`;
  const robots = noindex ? "noindex, nofollow" : "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
  const img = image.startsWith("http") ? image : `${SITE}${image}`;

  return (
    <>
      <title>{fullTitle}</title>
      {description && <meta name="description" content={description} />}
      <link rel="canonical" href={url} />
      <meta name="robots" content={robots} />
      <meta name="googlebot" content={robots} />

      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:url" content={url} />
      <meta property="og:image" content={img} />
      <meta property="og:image:alt" content={fullTitle} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content="SaaCare" />
      <meta property="og:locale" content="fr_CD" />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      {description && <meta name="twitter:description" content={description} />}
      <meta name="twitter:image" content={img} />
      <meta name="twitter:image:alt" content={fullTitle} />

      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />}
    </>
  );
}
