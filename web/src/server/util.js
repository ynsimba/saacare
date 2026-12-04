import { randomBytes, randomInt } from "node:crypto";

const ALPHANUM = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

/** Suffixe aléatoire en majuscules (équivalent de Str::random + strtoupper). */
export function randomCode(length = 8) {
  let out = "";
  for (let i = 0; i < length; i += 1) out += ALPHANUM[randomInt(ALPHANUM.length)];
  return out;
}

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("hex");
}

/** Date ISO 8601 ou null. */
export function iso(date) {
  return date ? new Date(date).toISOString() : null;
}

/** Date seule « AAAA-MM-JJ » ou null. */
export function dateOnly(date) {
  return date ? new Date(date).toISOString().slice(0, 10) : null;
}

/** Décimal Prisma / chaîne → nombre (null conservé). */
export function num(value) {
  if (value === null || value === undefined) return null;
  return Number(value);
}

export function int(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : fallback;
}

export function arr(value) {
  return Array.isArray(value) ? value : [];
}

/** « 150 000 CDF » (format de l'ancienne API : espace insécable fine absente). */
export function formatCdf(amount) {
  return `${new Intl.NumberFormat("fr-FR").format(Math.round(amount || 0)).replace(/ | /g, " ")} CDF`;
}

/** Parse « AAAA-MM-JJ » en Date UTC minuit (pour les colonnes DATE). */
export function parseDateOnly(value) {
  if (!value) return null;
  const d = new Date(`${String(value).slice(0, 10)}T00:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function startOfMonthUtc(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function monthKey(date) {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function filled(value) {
  return value !== null && value !== undefined && String(value).trim() !== "";
}
