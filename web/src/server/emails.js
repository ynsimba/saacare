import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { sendMail } from "./mail.js";

/**
 * E-mails transactionnels de sécurité du compte, envoyés depuis no-reply@saacare.com :
 * confirmation d'adresse à l'inscription, alerte de connexion, réinitialisation
 * et confirmation de changement de mot de passe.
 */

const NOREPLY = () => process.env.MAIL_NOREPLY || "SaaCare <no-reply@saacare.com>";
const baseUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
const VERIFY_TTL_MS = 48 * 3600_000;

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const firstName = (user) => String(user?.fullName || "").trim().split(/\s+/)[0] || "";

/* Jeton de confirmation d'adresse ------------------------------------------- */

function secret() {
  const key = process.env.APP_KEY || process.env.DATABASE_URL;
  if (!key) throw new Error("APP_KEY manquant : impossible de signer le lien de confirmation.");
  return createHmac("sha256", "saacare-email-verify").update(key).digest();
}

const sign = (payload) => createHmac("sha256", secret()).update(payload).digest("base64url");

/** Jeton signé (sans stockage) : lié à l'utilisateur et à son adresse actuelle, valable 48 h. */
export function emailVerificationToken(user) {
  const payload = Buffer.from(JSON.stringify({ u: user.id, e: user.email, x: Date.now() + VERIFY_TTL_MS })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** Contenu du jeton s'il est authentique et non expiré, sinon null. */
export function readEmailVerificationToken(token) {
  const [payload, sig] = String(token || "").split(".");
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data?.u || !data?.e || !(data.x > Date.now())) return null;
    return { userId: Number(data.u), email: String(data.e) };
  } catch {
    return null;
  }
}

/* Code de confirmation à l'inscription -------------------------------------- */

const CODE_TTL_MS = 15 * 60_000;

/**
 * Défi signé sans stockage : le code n'y figure pas (ni en clair ni haché), il n'entre que dans
 * la signature HMAC. Impossible donc de le retrouver hors ligne ; les essais en ligne sont
 * limités par le rythme de la route d'inscription et la durée de validité (15 min).
 */
const codeSignature = (payload, code) => createHmac("sha256", secret()).update(`${payload}|${code}`).digest("base64url");

export function createEmailCode(email) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const payload = Buffer.from(JSON.stringify({ e: email, x: Date.now() + CODE_TTL_MS, n: randomBytes(6).toString("base64url") })).toString("base64url");
  return { code, challenge: `${payload}.${codeSignature(payload, code)}`, expiresInMinutes: CODE_TTL_MS / 60_000 };
}

/** "ok" si le code correspond au défi émis pour cette adresse, sinon "expired" ou "invalid". */
export function checkEmailCode(email, challenge, code) {
  const [payload, sig] = String(challenge || "").split(".");
  if (!payload || !sig || !/^\d{6}$/.test(String(code || ""))) return "invalid";
  let data;
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return "invalid";
  }
  if (data?.e !== email) return "invalid";
  const expected = Buffer.from(codeSignature(payload, code));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return "invalid";
  return data.x > Date.now() ? "ok" : "expired";
}

/* Mise en page ------------------------------------------------------------- */

function layout({ preheader, title, intro, button, details, outro, footnote }) {
  const rows = details
    ? Object.entries(details)
        .filter(([, v]) => v)
        .map(
          ([k, v]) =>
            `<tr><td style="padding:6px 0;color:#5f6b68;font-size:14px;width:130px;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;color:#13201b;font-size:14px;font-weight:600">${esc(v)}</td></tr>`,
        )
        .join("")
    : "";
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title></head>
<body style="margin:0;background:#f4f5f3;font-family:Arial,Helvetica,sans-serif;color:#13201b">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader || "")}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f3;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 18px"><img src="${baseUrl()}/logo.png" alt="SaaCare" height="40" style="display:block;height:40px;border:0"></td></tr>
<tr><td style="background:#ffffff;border-radius:20px;padding:32px 28px">
<h1 style="margin:0 0 14px;font-size:22px;line-height:1.3;color:#01433d">${esc(title)}</h1>
${intro.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${p}</p>`).join("")}
${
  button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td style="border-radius:999px;background:#01433d"><a href="${esc(button.href)}" style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${esc(button.label)}</a></td></tr></table>
<p style="margin:0 0 14px;font-size:12px;line-height:1.5;color:#5f6b68">Si le bouton ne fonctionne pas, copiez ce lien dans votre navigateur :<br><a href="${esc(button.href)}" style="color:#01433d;word-break:break-all">${esc(button.href)}</a></p>`
    : ""
}
${rows ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:8px 0 16px;border-top:1px solid #e6e8e4;border-bottom:1px solid #e6e8e4">${rows}</table>` : ""}
${(outro || []).map((p) => `<p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#3d4a46">${p}</p>`).join("")}
</td></tr>
<tr><td style="padding:18px 8px;font-size:12px;line-height:1.5;color:#7b8783;text-align:center">
${footnote ? `${esc(footnote)}<br>` : "Cet e-mail est envoyé automatiquement depuis une adresse qui ne reçoit pas de réponse.<br>"}
Besoin d’aide ? <a href="${baseUrl()}/contact" style="color:#01433d">Contactez l’équipe SaaCare</a>.<br>© SaaCare · Kinshasa
</td></tr></table></td></tr></table></body></html>`;
}

const text = (lines) => lines.filter((l) => l != null).join("\n");

/** Envoi sans bloquer ni faire échouer la requête : un incident SMTP est journalisé. */
function deliver(label, message) {
  return sendMail({ from: NOREPLY(), account: "noreply", ...message }).catch((err) => {
    console.error(`[mail] ${label}`, err?.message);
    return null;
  });
}

/* Messages ------------------------------------------------------------------ */

/** Code à 6 chiffres saisi dans le formulaire d'inscription. Lève une erreur si l'envoi échoue. */
export function sendEmailCode(email, code, minutes = 15) {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`;
  return sendMail({
    from: NOREPLY(),
    account: "noreply",
    to: email,
    subject: `${code} est votre code de confirmation SaaCare`,
    html: layout({
      preheader: `Votre code : ${spaced}. Valable ${minutes} minutes.`,
      title: "Confirmez votre adresse e-mail",
      intro: [
        "Bonjour,",
        "Pour terminer votre inscription sur SaaCare, saisissez ce code dans le formulaire :",
        `<span style="display:inline-block;margin:6px 0;padding:14px 22px;border-radius:14px;background:#eef6ef;color:#01433d;font-size:30px;font-weight:800;letter-spacing:8px;font-family:'Courier New',monospace">${spaced}</span>`,
      ],
      outro: [
        `Ce code est valable ${minutes} minutes. Ne le communiquez à personne : l’équipe SaaCare ne vous le demandera jamais.`,
        "Si vous n’avez pas demandé à créer un compte SaaCare, ignorez simplement cet e-mail.",
      ],
    }),
    text: text([
      "Bonjour,",
      "",
      `Votre code de confirmation SaaCare : ${spaced}`,
      `Saisissez-le dans le formulaire d’inscription. Il est valable ${minutes} minutes.`,
      "",
      "Ne communiquez ce code à personne. Si vous n’avez pas demandé à créer un compte, ignorez cet e-mail.",
      "",
      "L’équipe SaaCare",
    ]),
  });
}

/**
 * Confirmation de commande envoyée au client dès l'enregistrement de sa demande de prestation.
 * Texte validé par SaaCare ; un court récapitulatif (référence, service, prestataire, date) l'accompagne.
 */
export function sendOrderConfirmation(client, order, { provider = null } = {}) {
  if (!client?.email) return Promise.resolve(null);
  const hi = firstName(client);
  const link = `${baseUrl()}/client/commandes/${order.id}/suivi`;
  const date = order.desiredDate
    ? new Date(order.desiredDate).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
    : "";
  const details = {
    Référence: order.reference,
    Service: order.metier || order.domain,
    "Prestataire souhaité": provider?.user?.fullName || "",
    "Date souhaitée": date,
    Lieu: [order.address, order.commune].filter(Boolean).join(", "),
  };
  return deliver("order-confirmation", {
    to: client.email,
    subject: `Votre commande SaaCare ${order.reference} est bien enregistrée`,
    html: layout({
      preheader: "Votre demande de prestation a bien été reçue et enregistrée.",
      title: "Votre commande est confirmée",
      intro: [
        `Bonjour${hi ? ` ${esc(hi)}` : ""},`,
        "Nous vous remercions d’avoir choisi SaaCare pour vous accompagner dans votre quotidien.",
        "Nous avons le plaisir de vous confirmer que votre demande de prestation a bien été reçue et enregistrée par nos services.",
        "Vous pouvez également suivre l’évolution de votre commande directement depuis votre espace client SaaCare.",
      ],
      button: { href: link, label: "Suivre ma commande" },
      details,
      outro: [
        "Nous vous remercions pour votre confiance et restons à votre entière disposition.",
        "Bien cordialement,",
        `<strong style="color:#01433d">L’équipe SaaCare</strong><br><span style="color:#5f6b68">Des services qui vous accompagnent.</span><br><a href="https://www.saacare.com" style="color:#01433d">www.saacare.com</a>`,
      ],
      footnote: "Cet e-mail a été généré automatiquement à la suite de votre demande de prestation.",
    }),
    text: text([
      `Bonjour${hi ? ` ${hi}` : ""},`,
      "",
      "Nous vous remercions d’avoir choisi SaaCare pour vous accompagner dans votre quotidien.",
      "",
      "Nous avons le plaisir de vous confirmer que votre demande de prestation a bien été reçue et enregistrée par nos services.",
      "",
      "Vous pouvez également suivre l’évolution de votre commande directement depuis votre espace client SaaCare :",
      link,
      "",
      ...Object.entries(details)
        .filter(([, v]) => v)
        .map(([k, v]) => `${k} : ${v}`),
      "",
      "Nous vous remercions pour votre confiance et restons à votre entière disposition.",
      "",
      "Bien cordialement,",
      "",
      "L’équipe SaaCare",
      "Des services qui vous accompagnent.",
      "www.saacare.com",
      "",
      "Cet e-mail a été généré automatiquement à la suite de votre demande de prestation.",
    ]),
  });
}

export function sendEmailVerification(user) {
  const link = `${baseUrl()}/email/confirmer?token=${encodeURIComponent(emailVerificationToken(user))}`;
  const hi = firstName(user);
  return deliver("verification", {
    to: user.email,
    subject: "Confirmez votre adresse e-mail SaaCare",
    html: layout({
      preheader: "Un dernier clic pour activer votre adresse e-mail.",
      title: "Confirmez votre adresse e-mail",
      intro: [
        `Bonjour${hi ? ` ${esc(hi)}` : ""},`,
        "Bienvenue sur SaaCare ! Pour sécuriser votre compte et recevoir nos messages importants, confirmez que cette adresse vous appartient.",
      ],
      button: { href: link, label: "Confirmer mon adresse" },
      outro: ["Ce lien est valable 48 heures.", "Si vous n’avez pas créé de compte SaaCare, ignorez simplement cet e-mail."],
    }),
    text: text([
      `Bonjour${hi ? ` ${hi}` : ""},`,
      "",
      "Bienvenue sur SaaCare ! Confirmez votre adresse e-mail en ouvrant ce lien (valable 48 heures) :",
      link,
      "",
      "Si vous n’avez pas créé de compte SaaCare, ignorez cet e-mail.",
      "",
      "L’équipe SaaCare",
    ]),
  });
}

function deviceOf(userAgent = "", client = "") {
  if (client === "mobile") return "Application mobile SaaCare";
  const ua = String(userAgent);
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS X/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return [browser, os].filter(Boolean).join(" sur ") || "Appareil inconnu";
}

const kinshasaTime = (d = new Date()) =>
  d.toLocaleString("fr-FR", { timeZone: "Africa/Kinshasa", dateStyle: "full", timeStyle: "short" });

export function sendLoginAlert(user, { ip, userAgent, client } = {}) {
  const hi = firstName(user);
  const when = kinshasaTime();
  const device = deviceOf(userAgent, client);
  const reset = `${baseUrl()}/mot-de-passe/oublie`;
  return deliver("login alert", {
    to: user.email,
    subject: "Nouvelle connexion à votre compte SaaCare",
    html: layout({
      preheader: `Connexion le ${when}.`,
      title: "Nouvelle connexion à votre compte",
      intro: [`Bonjour${hi ? ` ${esc(hi)}` : ""},`, "Une connexion à votre compte SaaCare vient d’avoir lieu."],
      details: { Date: `${when} (heure de Kinshasa)`, Appareil: device, "Adresse IP": ip || "" },
      outro: [
        "C’était vous ? Aucune action n’est nécessaire.",
        `Ce n’était pas vous ? <a href="${reset}" style="color:#01433d;font-weight:700">Changez votre mot de passe</a> sans attendre : toutes les autres sessions seront fermées.`,
      ],
    }),
    text: text([
      `Bonjour${hi ? ` ${hi}` : ""},`,
      "",
      "Une connexion à votre compte SaaCare vient d’avoir lieu.",
      `Date : ${when} (heure de Kinshasa)`,
      `Appareil : ${device}`,
      ip ? `Adresse IP : ${ip}` : null,
      "",
      `Ce n’était pas vous ? Changez votre mot de passe : ${reset}`,
      "",
      "L’équipe SaaCare",
    ]),
  });
}

export function sendPasswordResetEmail(user, link) {
  const hi = firstName(user);
  return deliver("reset password", {
    to: user.email,
    subject: "Réinitialisez votre mot de passe SaaCare",
    html: layout({
      preheader: "Lien de réinitialisation valable 60 minutes.",
      title: "Réinitialisation du mot de passe",
      intro: [`Bonjour${hi ? ` ${esc(hi)}` : ""},`, "Vous avez demandé à choisir un nouveau mot de passe pour votre compte SaaCare."],
      button: { href: link, label: "Choisir un nouveau mot de passe" },
      outro: ["Ce lien est valable 60 minutes et ne peut servir qu’une fois.", "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail : votre mot de passe reste inchangé."],
    }),
    text: text([
      `Bonjour${hi ? ` ${hi}` : ""},`,
      "",
      "Pour choisir un nouveau mot de passe, ouvrez ce lien (valable 60 minutes) :",
      link,
      "",
      "Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.",
      "",
      "L’équipe SaaCare",
    ]),
  });
}

export function sendPasswordChangedEmail(user, { ip, userAgent, client } = {}) {
  const hi = firstName(user);
  const when = kinshasaTime();
  const reset = `${baseUrl()}/mot-de-passe/oublie`;
  return deliver("password changed", {
    to: user.email,
    subject: "Votre mot de passe SaaCare a été modifié",
    html: layout({
      preheader: "Confirmation du changement de mot de passe.",
      title: "Mot de passe modifié",
      intro: [`Bonjour${hi ? ` ${esc(hi)}` : ""},`, "Le mot de passe de votre compte SaaCare vient d’être modifié. Par sécurité, les autres sessions ouvertes ont été fermées."],
      details: { Date: `${when} (heure de Kinshasa)`, Appareil: deviceOf(userAgent, client), "Adresse IP": ip || "" },
      outro: [`Ce n’était pas vous ? <a href="${reset}" style="color:#01433d;font-weight:700">Réinitialisez votre mot de passe</a> immédiatement et contactez-nous.`],
    }),
    text: text([
      `Bonjour${hi ? ` ${hi}` : ""},`,
      "",
      `Le mot de passe de votre compte SaaCare a été modifié le ${when} (heure de Kinshasa).`,
      "",
      `Ce n’était pas vous ? Réinitialisez votre mot de passe : ${reset}`,
      "",
      "L’équipe SaaCare",
    ]),
  });
}
