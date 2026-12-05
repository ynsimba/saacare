import nodemailer from "nodemailer";

const transporters = new Map();

/**
 * Comptes d'envoi : « default » (hello@, formulaires) et « noreply » (sécurité du compte).
 * Le compte no-reply a ses propres identifiants ; à défaut, il reprend ceux du compte principal.
 */
function credentials(account = "default") {
  if (account === "noreply" && process.env.SMTP_NOREPLY_USER && process.env.SMTP_NOREPLY_PASSWORD) {
    return { user: process.env.SMTP_NOREPLY_USER, pass: process.env.SMTP_NOREPLY_PASSWORD };
  }
  return { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD };
}

export function mailConfigured(account = "default") {
  const { user, pass } = credentials(account);
  return Boolean(process.env.SMTP_HOST && user && pass);
}

/** Transport SMTP (sans pool : une connexion par envoi, adaptée à un processus souvent recyclé). */
function transport(account, port) {
  const auth = credentials(account);
  const key = `${auth.user}:${port}`;
  if (transporters.has(key)) return transporters.get(key);
  const t = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
  transporters.set(key, t);
  return t;
}

/** Erreur de liaison (port filtré, connexion coupée) plutôt que refus du serveur : un autre port peut passer. */
const isConnectionError = (err) =>
  ["ECONNECTION", "ETIMEDOUT", "ESOCKET", "ECONNRESET", "ECONNREFUSED", "EDNS"].includes(err?.code) ||
  /connection closed|timeout|socket/i.test(String(err?.message || ""));

export function contactRecipients() {
  return String(process.env.CONTACT_RECIPIENTS || "hello@saacare.com")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);
}

const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

/** Tableau « libellé → valeur » en HTML simple (e-mails internes). */
export function rowsToHtml(title, rows) {
  const body = Object.entries(rows)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px;color:#657574;vertical-align:top">${escapeHtml(k)}</td><td style="padding:6px 12px;color:#102a2a;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`,
    )
    .join("");
  return `<div style="font-family:Arial,sans-serif"><h2 style="color:#01433d">${escapeHtml(title)}</h2><table style="border-collapse:collapse">${body}</table></div>`;
}

/**
 * Envoie un e-mail. Sans SMTP configuré : journalise en développement,
 * lève une erreur en production (l'appelant décide quoi faire).
 */
export async function sendMail({ to, subject, html, text, replyTo, from, account = "default" }) {
  if (!mailConfigured(account)) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[mail:dev] → ${[].concat(to).join(", ")} · ${subject}\n${text || html}`);
      return { dev: true };
    }
    throw new Error("SMTP non configuré");
  }
  const message = { from: from || process.env.MAIL_FROM || "SaaCare <hello@saacare.com>", to, subject, html, text, replyTo };
  const primary = Number(process.env.SMTP_PORT || 465);
  // Repli : 465 (TLS direct) ↔ 587 (STARTTLS) si la connexion échoue sur le premier port.
  const ports = [primary, primary === 465 ? 587 : 465];
  let lastError;
  for (const port of ports) {
    try {
      return await transport(account, port).sendMail(message);
    } catch (err) {
      lastError = err;
      console.error(`[mail] échec port ${port} (${account}) : ${err?.code || ""} ${err?.responseCode || ""} ${err?.message || err}`);
      if (!isConnectionError(err)) break;
    }
  }
  throw lastError;
}
