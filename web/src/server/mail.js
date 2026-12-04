import nodemailer from "nodemailer";

let transporter = null;

export function mailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);
}

function transport() {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT || 465);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
  });
  return transporter;
}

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
export async function sendMail({ to, subject, html, text, replyTo }) {
  if (!mailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[mail:dev] → ${[].concat(to).join(", ")} · ${subject}\n${text || html}`);
      return { dev: true };
    }
    throw new Error("SMTP non configuré");
  }
  return transport().sendMail({
    from: process.env.MAIL_FROM || "SaaCare <hello@saacare.com>",
    to,
    subject,
    html,
    text,
    replyTo,
  });
}
