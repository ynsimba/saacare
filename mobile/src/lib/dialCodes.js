/**
 * Indicatifs téléphoniques internationaux.
 * Les premiers pays sont les plus fréquents pour SaaCare (RDC, voisins, diaspora) ;
 * le reste suit l'ordre alphabétique français.
 */
const FREQUENT = [
  ["CD", "RD Congo", "243"],
  ["CG", "Congo-Brazzaville", "242"],
  ["AO", "Angola", "244"],
  ["BE", "Belgique", "32"],
  ["FR", "France", "33"],
  ["CA", "Canada", "1"],
  ["US", "États-Unis", "1"],
];

const OTHERS = [
  ["ZA", "Afrique du Sud", "27"],
  ["DZ", "Algérie", "213"],
  ["DE", "Allemagne", "49"],
  ["SA", "Arabie saoudite", "966"],
  ["AR", "Argentine", "54"],
  ["AU", "Australie", "61"],
  ["AT", "Autriche", "43"],
  ["BJ", "Bénin", "229"],
  ["BW", "Botswana", "267"],
  ["BR", "Brésil", "55"],
  ["BF", "Burkina Faso", "226"],
  ["BI", "Burundi", "257"],
  ["CM", "Cameroun", "237"],
  ["CV", "Cap-Vert", "238"],
  ["CF", "Centrafrique", "236"],
  ["CL", "Chili", "56"],
  ["CN", "Chine", "86"],
  ["CO", "Colombie", "57"],
  ["KM", "Comores", "269"],
  ["KR", "Corée du Sud", "82"],
  ["CI", "Côte d’Ivoire", "225"],
  ["DK", "Danemark", "45"],
  ["DJ", "Djibouti", "253"],
  ["EG", "Égypte", "20"],
  ["AE", "Émirats arabes unis", "971"],
  ["ER", "Érythrée", "291"],
  ["ES", "Espagne", "34"],
  ["SZ", "Eswatini", "268"],
  ["ET", "Éthiopie", "251"],
  ["FI", "Finlande", "358"],
  ["GA", "Gabon", "241"],
  ["GM", "Gambie", "220"],
  ["GH", "Ghana", "233"],
  ["GR", "Grèce", "30"],
  ["GN", "Guinée", "224"],
  ["GQ", "Guinée équatoriale", "240"],
  ["GW", "Guinée-Bissau", "245"],
  ["HT", "Haïti", "509"],
  ["IN", "Inde", "91"],
  ["IE", "Irlande", "353"],
  ["IL", "Israël", "972"],
  ["IT", "Italie", "39"],
  ["JP", "Japon", "81"],
  ["KE", "Kenya", "254"],
  ["LS", "Lesotho", "266"],
  ["LB", "Liban", "961"],
  ["LR", "Liberia", "231"],
  ["LY", "Libye", "218"],
  ["LU", "Luxembourg", "352"],
  ["MG", "Madagascar", "261"],
  ["MW", "Malawi", "265"],
  ["ML", "Mali", "223"],
  ["MA", "Maroc", "212"],
  ["MU", "Maurice", "230"],
  ["MR", "Mauritanie", "222"],
  ["MX", "Mexique", "52"],
  ["MC", "Monaco", "377"],
  ["MZ", "Mozambique", "258"],
  ["NA", "Namibie", "264"],
  ["NE", "Niger", "227"],
  ["NG", "Nigeria", "234"],
  ["NO", "Norvège", "47"],
  ["UG", "Ouganda", "256"],
  ["NL", "Pays-Bas", "31"],
  ["PL", "Pologne", "48"],
  ["PT", "Portugal", "351"],
  ["QA", "Qatar", "974"],
  ["GB", "Royaume-Uni", "44"],
  ["RU", "Russie", "7"],
  ["RW", "Rwanda", "250"],
  ["ST", "Sao Tomé-et-Principe", "239"],
  ["SN", "Sénégal", "221"],
  ["SC", "Seychelles", "248"],
  ["SL", "Sierra Leone", "232"],
  ["SO", "Somalie", "252"],
  ["SD", "Soudan", "249"],
  ["SS", "Soudan du Sud", "211"],
  ["SE", "Suède", "46"],
  ["CH", "Suisse", "41"],
  ["TZ", "Tanzanie", "255"],
  ["TD", "Tchad", "235"],
  ["TG", "Togo", "228"],
  ["TN", "Tunisie", "216"],
  ["TR", "Turquie", "90"],
  ["UA", "Ukraine", "380"],
  ["ZM", "Zambie", "260"],
  ["ZW", "Zimbabwe", "263"],
];

/** Drapeau emoji à partir du code ISO à deux lettres. */
const flagOf = (iso) => String.fromCodePoint(...[...iso].map((c) => 0x1f1a5 + c.charCodeAt(0)));

const toCountry = ([iso, name, dial]) => ({ iso, name, dial: `+${dial}`, flag: flagOf(iso) });

export const FREQUENT_COUNTRIES = FREQUENT.map(toCountry);
export const COUNTRIES = [...FREQUENT_COUNTRIES, ...OTHERS.map(toCountry)];
export const DEFAULT_COUNTRY = COUNTRIES[0];

export const countryByIso = (iso) => COUNTRIES.find((c) => c.iso === iso) || DEFAULT_COUNTRY;

/**
 * Numéro saisi en format international (« +33 6 … ») : retrouve le pays par l'indicatif
 * le plus long qui correspond. Renvoie { country, rest } ou null.
 */
export function splitInternational(value, preferIso) {
  const digits = value.replace(/[^\d+]/g, "");
  if (!digits.startsWith("+")) return null;
  const body = digits.slice(1);
  let best = null;
  for (const c of COUNTRIES) {
    const code = c.dial.slice(1);
    if (!body.startsWith(code)) continue;
    const bestLen = best ? best.dial.length - 1 : 0;
    // À indicatif égal (+1 : Canada / États-Unis), on garde le pays déjà choisi.
    if (!best || code.length > bestLen || (code.length === bestLen && c.iso === preferIso)) best = c;
  }
  if (!best) return null;
  return { country: best, rest: body.slice(best.dial.length - 1) };
}

/** Normalise pour la recherche : minuscules, sans accents. */
export const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
