/**
 * Liens vers l'application SaaCare : la connexion et l'inscription se font dans l'app,
 * pas sur le site vitrine. NEXT_PUBLIC_APP_URL permet de viser l'app locale en développement
 * (ex. http://localhost:3001).
 */
export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://m.saacare.com").replace(/\/$/, "");
export const APP_LOGIN = `${APP_URL}/login/`;
export const APP_SIGNUP = `${APP_URL}/inscription/`;
/** Installation de l'app web : l'app ouvre son panneau d'installation (le navigateur l'exige). */
export const APP_INSTALL = `${APP_URL}/?installer=1`;
/**
 * APK Android signé, servi avec l'app web (m.saacare.com/telechargement/) : hors de l'archive
 * Hostinger du site (limite de 10 Mo) et conservé d'un redéploiement à l'autre.
 */
export const APK_URL = process.env.NEXT_PUBLIC_APK_URL || `${APP_URL}/telechargement/saacare.apk`;
