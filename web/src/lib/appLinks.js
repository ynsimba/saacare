/**
 * Liens vers l'application SaaCare : la connexion et l'inscription se font dans l'app,
 * pas sur le site vitrine. NEXT_PUBLIC_APP_URL permet de viser l'app locale en développement
 * (ex. http://localhost:3001).
 */
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://m.saacare.com").replace(/\/$/, "");
export const APP_LOGIN = `${APP_URL}/login/`;
export const APP_SIGNUP = `${APP_URL}/inscription/`;
