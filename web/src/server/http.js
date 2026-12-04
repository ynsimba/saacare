import { z } from "zod";

/** Erreur métier renvoyée telle quelle au client : `{ error, details? }`. */
export class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const notFound = (message = "Ressource introuvable.") => new HttpError(404, message);
export const forbidden = (message = "Accès non autorisé pour ce rôle.") => new HttpError(403, message);
export const unprocessable = (message, extra) => new HttpError(422, message, extra);
export const badRequest = (message, extra) => new HttpError(400, message, extra);

export function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers });
}

/* ------------------------------------------------------------------ */
/* Validation (zod) — même format d'erreur que l'ancienne API Laravel */
/* ------------------------------------------------------------------ */

const FR_DEFAULT = "Vérifiez les informations saisies.";

function issuesToDetails(issues) {
  const details = {};
  for (const issue of issues) {
    const key = issue.path.length ? issue.path.join(".") : "_";
    let message = issue.message;
    if (!message || /^(Invalid|Required|Expected)/i.test(message)) {
      message = issue.code === "invalid_type" && issue.input === undefined
        ? `Le champ ${key} est obligatoire.`
        : FR_DEFAULT;
    }
    (details[key] ||= []).push(message);
  }
  return details;
}

/** Valide `data` ; lève une erreur 422 `{ error, details }` si invalide. */
export function validate(schema, data) {
  const result = schema.safeParse(data ?? {});
  if (!result.success) {
    const details = issuesToDetails(result.error.issues);
    const first = Object.values(details).flat()[0] || FR_DEFAULT;
    throw new HttpError(422, first, { details });
  }
  return result.data;
}

/* Petits constructeurs zod réutilisés ------------------------------- */

/** Chaîne facultative : "", null et absent deviennent `undefined`. */
export const optStr = (max = 255) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), z.string().trim().max(max).optional());

export const reqStr = (max = 255, message) =>
  z.string({ error: message }).trim().min(1, message).max(max);

export const optInt = (min = 0, max = 2_000_000_000) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().int().min(min).max(max).optional(),
  );

export const optNum = (min, max) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z.number().min(min).max(max).optional().nullable(),
  );

export const isoDate = (message = "Date invalide.") =>
  z.string().refine((v) => !Number.isNaN(Date.parse(v)), message);

export const optDate = (message) =>
  z.preprocess((v) => (v === "" || v === null ? undefined : v), isoDate(message).optional());

export const bool = () =>
  z.preprocess((v) => (v === "1" || v === 1 || v === "true" ? true : v === "0" || v === 0 || v === "false" ? false : v), z.boolean());

/* ------------------------------------------------------------------ */
/* Limitation de débit (mémoire du processus)                          */
/* ------------------------------------------------------------------ */

const buckets = globalThis.__saacareRateBuckets ?? new Map();
globalThis.__saacareRateBuckets = buckets;

/**
 * Fenêtre glissante simple : `max` requêtes par `windowSec` pour une clé.
 * Suffisant pour un serveur Node unique (Hostinger, VPS) ; à remplacer par
 * Redis si l'application tourne sur plusieurs instances.
 */
export function rateLimit(key, max, windowSec) {
  const now = Date.now();
  const windowMs = windowSec * 1000;
  const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    const retryAfter = Math.ceil((windowMs - (now - hits[0])) / 1000);
    throw new HttpError(429, "Trop de tentatives. Réessayez dans quelques instants.", {
      headers: { "Retry-After": String(retryAfter) },
    });
  }
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 20_000) {
    for (const [k, v] of buckets) if (!v.length || now - v[v.length - 1] > windowMs) buckets.delete(k);
  }
}

export function clientIp(request) {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "0.0.0.0";
}

/* ------------------------------------------------------------------ */
/* CORS — app mobile Capacitor et front-ends autorisés                 */
/* ------------------------------------------------------------------ */

function allowedOrigins() {
  return String(process.env.CORS_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

export function corsHeaders(request) {
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigins().includes(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Authorization,Content-Type,Accept,X-Request-Id",
    "Access-Control-Max-Age": "600",
    Vary: "Origin",
  };
}
