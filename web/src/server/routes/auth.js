import { z } from "zod";
import { prisma } from "../db.js";
import {
  hashPassword,
  issueToken,
  listSessions,
  revokeOtherTokens,
  revokeToken,
  verifyPassword,
} from "../auth.js";
import { HttpError, optDate, optStr, reqStr, validate } from "../http.js";
import { initialsOf } from "../identity.js";
import {
  checkEmailCode,
  createEmailCode,
  readEmailVerificationToken,
  sendEmailCode,
  sendEmailVerification,
  sendLoginAlert,
  sendPasswordChangedEmail,
  sendPasswordResetEmail,
} from "../emails.js";
import { storeApplicationDocuments } from "../media.js";
import { audit } from "../audit.js";
import { notifyAdmins } from "../notify.js";
import { markProviderAvailableOnLogin } from "./recruitment.js";
import { publicUser } from "../serializers.js";
import { parseDateOnly, randomToken } from "../util.js";
import { createHash } from "node:crypto";

const DOC_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const DATA_URL = /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=\s]+$/;

const documentSchema = (label) =>
  z.object(
    {
      name: z.string().max(255),
      mime: z.enum(DOC_MIMES, { error: "Format de fichier non accepté : JPG, PNG, WebP ou PDF uniquement." }),
      dataUrl: z
        .string()
        .max(6_000_000, "Fichier trop volumineux (4 Mo maximum).")
        .regex(DATA_URL, "Fichier invalide : JPG, PNG, WebP ou PDF uniquement."),
    },
    { error: `${label} est obligatoire.` },
  );

const password = z
  .string({ error: "Le mot de passe est obligatoire." })
  .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
  .max(72, "Le mot de passe ne peut pas dépasser 72 caractères.");

const email = z
  .string({ error: "L’e-mail est obligatoire." })
  .trim()
  .toLowerCase()
  .email("Indiquez une adresse e-mail valide.")
  .max(255);

const baseRegister = z.object({
  email,
  password,
  fullName: reqStr(255, "Le nom complet est obligatoire."),
  phone: optStr(50),
  commune: optStr(120),
  address: optStr(500),
  role: z.enum(["client", "prestataire"], { error: "Le type de compte est invalide." }).optional(),
});

const req = (max, message) => reqStr(max, message);

const providerRegister = baseRegister.extend({
  phone: req(50, "Le téléphone est obligatoire."),
  commune: req(120, "La commune est obligatoire."),
  address: req(500, "L’adresse est obligatoire."),
  domain: req(120, "Le domaine est obligatoire."),
  metier: req(120, "Le métier est obligatoire."),
  bio: optStr(2000),
  lastName: req(120, "Le nom est obligatoire."),
  middleName: req(120, "Le post-nom est obligatoire."),
  firstName: req(120, "Le prénom est obligatoire."),
  maritalStatus: req(32, "L’état civil est obligatoire."),
  birthPlace: req(255, "Le lieu de naissance est obligatoire."),
  birthDate: z
    .string({ error: "La date de naissance est obligatoire." })
    .refine((v) => !Number.isNaN(Date.parse(v)) && new Date(v) < new Date(new Date().toDateString()), "La date de naissance doit être dans le passé."),
  religion: req(64, "La religion est obligatoire."),
  idType: req(32, "Le type de pièce est obligatoire."),
  idIssuedAt: z.string({ error: "La date de délivrance est obligatoire." }).refine((v) => !Number.isNaN(Date.parse(v)), "Date de délivrance invalide."),
  idExpiresAt: z.string({ error: "La date d’expiration est obligatoire." }).refine((v) => !Number.isNaN(Date.parse(v)), "Date d’expiration invalide."),
  emergencyName: req(255, "Le contact d’urgence est obligatoire."),
  emergencyPhone: req(50, "Le téléphone d’urgence est obligatoire."),
  emergencyRelation: req(32, "Le lien avec le contact d’urgence est obligatoire."),
  documents: z.object(
    {
      photo: documentSchema("La photo"),
      identity: documentSchema("La pièce d’identité"),
      cv: documentSchema("Le CV"),
      motivationLetter: documentSchema("La lettre de motivation"),
    },
    { error: "Tous les documents sont obligatoires." },
  ),
}).refine((d) => new Date(d.idExpiresAt) >= new Date(d.idIssuedAt), {
  path: ["idExpiresAt"],
  message: "La date d’expiration doit être après la délivrance.",
});

async function logLogin({ user, email: mail, success, ip, request }) {
  await prisma.loginLog.create({
    data: {
      userId: user?.id ?? null,
      email: mail,
      role: user?.role ?? null,
      success,
      ipAddress: ip?.slice(0, 45) ?? null,
      userAgent: (request.headers.get("user-agent") || "").slice(0, 1000),
      method: "password",
    },
  });
}

/** Contexte de la requête repris dans les e-mails de sécurité (appareil, adresse IP). */
const requestInfo = (ctx) => ({
  ip: ctx.ip,
  userAgent: ctx.request.headers.get("user-agent") || "",
  client: ctx.request.headers.get("x-client") || "",
});

const loadUser = (id) => prisma.user.findUnique({ where: { id }, include: { providerProfile: true } });

const ACCOUNT_EXISTS = "Un compte existe déjà avec cet e-mail. Connectez-vous ou utilisez une autre adresse.";

async function assertEmailFree(address) {
  if (await prisma.user.findUnique({ where: { email: address }, select: { id: true } })) {
    throw new HttpError(422, ACCOUNT_EXISTS, { details: { email: [ACCOUNT_EXISTS] } });
  }
}

export function registerAuthRoutes(r) {
  /* Code de confirmation envoyé avant l'inscription (no-reply). */
  r.post("/register/code", async (ctx) => {
    const data = validate(z.object({ email }), await ctx.body());
    await assertEmailFree(data.email);
    const { code, challenge, expiresInMinutes } = createEmailCode(data.email);
    try {
      await sendEmailCode(data.email, code, expiresInMinutes);
    } catch (err) {
      console.error("[mail] register code", err?.message);
      throw new HttpError(503, "Impossible d’envoyer le code pour le moment. Réessayez dans quelques instants.");
    }
    return { challenge, expiresInMinutes, message: `Un code à 6 chiffres a été envoyé à ${data.email}.` };
  }, { limit: [5, 600, "register-code"] });

  r.post("/register", async (ctx) => {
    const raw = await ctx.body();
    const isProvider = (raw.role ?? "client") === "prestataire";
    const data = validate(isProvider ? providerRegister : baseRegister, raw);

    await assertEmailFree(data.email);

    // Adresse prouvée par le code à 6 chiffres reçu par e-mail (POST /register/code).
    const codeState = checkEmailCode(data.email, raw.emailChallenge, String(raw.emailCode ?? "").replace(/\s/g, ""));
    if (codeState !== "ok") {
      const message = !raw.emailChallenge
        ? "Confirmez votre e-mail : demandez le code à 6 chiffres puis saisissez-le dans le formulaire."
        : codeState === "expired"
          ? "Ce code a expiré. Demandez un nouveau code de confirmation."
          : "Code de confirmation incorrect. Vérifiez l’e-mail reçu ou demandez un nouveau code.";
      throw new HttpError(422, message, { details: { emailCode: [message] } });
    }

    const role = data.role ?? "client";
    const user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          email: data.email,
          emailVerifiedAt: new Date(),
          password: await hashPassword(data.password),
          fullName: data.fullName,
          phone: data.phone ?? "",
          commune: data.commune ?? "",
          address: data.address ?? "",
          role,
        },
      });
      if (role === "prestataire") {
        const profile = await tx.providerProfile.create({
          data: {
            userId: created.id,
            status: "pending",
            domain: data.domain,
            metier: data.metier,
            lastName: data.lastName,
            middleName: data.middleName,
            firstName: data.firstName,
            initials: initialsOf(data.firstName, data.lastName, data.fullName),
            maritalStatus: data.maritalStatus,
            birthPlace: data.birthPlace,
            birthDate: parseDateOnly(data.birthDate),
            religion: data.religion,
            idType: data.idType,
            idIssuedAt: parseDateOnly(data.idIssuedAt),
            idExpiresAt: parseDateOnly(data.idExpiresAt),
            emergencyName: data.emergencyName,
            emergencyPhone: data.emergencyPhone,
            emergencyRelation: data.emergencyRelation,
            bio: data.bio ?? null,
            applicationDocuments: data.documents,
            zones: data.commune ? [data.commune] : [],
          },
        });
        // Module Recrutement : la candidature réutilise le profil (aucune ressaisie).
        const application = await tx.application.create({
          data: { userId: created.id, providerProfileId: profile.id, stage: "submitted", source: "site" },
        });
        await tx.applicationEvent.create({
          data: { applicationId: application.id, actorId: created.id, type: "submitted", toStage: "submitted", note: "Candidature en ligne" },
        });
      }
      return created;
    });

    if (role === "prestataire") {
      // Pièces jointes : envoyées sur Cloudinary (privé) une fois le compte créé ; en base si indisponible.
      const stored = await storeApplicationDocuments(data.documents, user.id);
      if (stored !== data.documents) {
        await prisma.providerProfile.update({ where: { userId: user.id }, data: { applicationDocuments: stored } });
      }
      // Une alerte (in-app + push) par candidature : c'est le cœur du back-office.
      await notifyAdmins({
        title: "Nouvelle candidature prestataire",
        body: `${data.fullName}${data.metier ? ` — ${data.metier}` : ""}${data.commune ? ` · ${data.commune}` : ""}`,
        type: "account",
        link: "/admin/recrutement",
        permission: "recruitment.view",
      });
    }

    const token = await issueToken(user.id);
    return [{ token: token.plainText, user: publicUser(await loadUser(user.id)) }, 201];
  }, { limit: [5, 60, "register"] });

  r.post("/login", async (ctx) => {
    const data = validate(z.object({ email, password: z.string({ error: "Le mot de passe est obligatoire." }).min(1, "Le mot de passe est obligatoire.") }), await ctx.body());
    const user = await prisma.user.findUnique({ where: { email: data.email }, include: { providerProfile: true } });
    const ok = user && (await verifyPassword(data.password, user.password));
    await logLogin({ user, email: data.email, success: Boolean(ok), ip: ctx.ip, request: ctx.request });
    if (!ok) {
      throw new HttpError(422, "E-mail ou mot de passe incorrect.", { details: { email: ["E-mail ou mot de passe incorrect."] } });
    }
    const token = await issueToken(user.id, ctx.request.headers.get("x-client") === "mobile" ? "mobile" : "spa");
    // Recrutement : un prestataire activé devient disponible dès sa première connexion.
    await markProviderAvailableOnLogin(user);
    // Alerte de sécurité à chaque connexion réussie.
    sendLoginAlert(user, requestInfo(ctx));
    return { token: token.plainText, user: publicUser(user) };
  }, { limit: [10, 60, "login"] });

  /* Mot de passe oublié — réponse identique que le compte existe ou non. */
  r.post("/password/forgot", async (ctx) => {
    const data = validate(z.object({ email }), await ctx.body());
    const user = await prisma.user.findUnique({ where: { email: data.email } });
    if (user) {
      const token = randomToken(32);
      await prisma.passwordResetToken.upsert({
        where: { email: data.email },
        update: { token: createHash("sha256").update(token).digest("hex"), createdAt: new Date() },
        create: { email: data.email, token: createHash("sha256").update(token).digest("hex"), createdAt: new Date() },
      });
      const base = (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
      const link = `${base}/mot-de-passe/reinitialiser?token=${token}&email=${encodeURIComponent(data.email)}`;
      await sendPasswordResetEmail(user, link);
    }
    return { ok: true, message: "Si un compte existe avec cet e-mail, un lien de réinitialisation vient d’être envoyé." };
  }, { limit: [5, 300, "forgot"] });

  r.post("/password/reset", async (ctx) => {
    const data = validate(
      z.object({
        email,
        token: z.string().min(20, "Lien invalide."),
        password,
        confirmPassword: z.string(),
      }).refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "Les mots de passe ne correspondent pas." }),
      await ctx.body(),
    );
    const row = await prisma.passwordResetToken.findUnique({ where: { email: data.email } });
    const hashed = createHash("sha256").update(data.token).digest("hex");
    const fresh = row?.createdAt && Date.now() - row.createdAt.getTime() < 60 * 60_000;
    if (!row || row.token !== hashed || !fresh) {
      throw new HttpError(422, "Ce lien de réinitialisation est invalide ou a expiré. Faites une nouvelle demande.");
    }
    const user = await prisma.user.update({ where: { email: data.email }, data: { password: await hashPassword(data.password) } });
    await prisma.passwordResetToken.delete({ where: { email: data.email } });
    await revokeOtherTokens(user.id, null);
    // Le lien reçu par e-mail prouve aussi la possession de l'adresse.
    if (!user.emailVerifiedAt) await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    sendPasswordChangedEmail(user, requestInfo(ctx));
    return { ok: true, message: "Mot de passe mis à jour. Vous pouvez vous connecter." };
  }, { limit: [10, 300, "reset"] });

  r.get("/me", async (ctx) => ({ user: publicUser(ctx.user) }), { auth: true });

  r.post("/logout", async (ctx) => {
    await revokeToken(ctx.tokenId);
    return { ok: true };
  }, { auth: true });

  /* Sessions et appareils connectés ----------------------------------------- */

  r.get("/sessions", async (ctx) => ({ items: await listSessions(ctx.user.id, ctx.tokenId) }), { auth: true });

  r.delete("/sessions/:id", async (ctx) => {
    const id = ctx.id();
    const { count } = await prisma.accessToken.deleteMany({ where: { id, tokenableId: ctx.user.id } });
    if (!count) throw new HttpError(404, "Session introuvable.");
    await audit(ctx, "session.revoke", { entityType: "user", entityId: ctx.user.id, summary: "Session fermée par l'utilisateur" });
    return { ok: true };
  }, { auth: true, limit: [20, 60, "sensitive"] });

  r.post("/sessions/revoke-others", async (ctx) => {
    await revokeOtherTokens(ctx.user.id, ctx.tokenId);
    await audit(ctx, "session.revoke_others", { entityType: "user", entityId: ctx.user.id, summary: "Autres sessions fermées par l'utilisateur" });
    return { ok: true };
  }, { auth: true, limit: [6, 60, "sensitive"] });

  r.patch("/me", async (ctx) => {
    const data = validate(
      z.object({
        fullName: reqStr(255, "Le nom complet est obligatoire."),
        phone: optStr(50),
        commune: optStr(120),
        address: optStr(500),
      }),
      await ctx.body(),
    );
    await prisma.user.update({
      where: { id: ctx.user.id },
      data: { fullName: data.fullName, phone: data.phone ?? "", commune: data.commune ?? "", address: data.address ?? "" },
    });
    return { user: publicUser(await loadUser(ctx.user.id)) };
  }, { auth: true });

  r.patch("/me/password", async (ctx) => {
    const raw = await ctx.body();
    // Compte sans mot de passe (ex. ancien compte Google) : on en définit un sans demander l'actuel.
    const hasPassword = Boolean(ctx.user.password);
    const data = validate(
      z.object({
        currentPassword: hasPassword ? z.string({ error: "Le mot de passe actuel est obligatoire." }).min(1, "Le mot de passe actuel est obligatoire.") : z.string().optional(),
        newPassword: password,
        confirmPassword: z.string(),
      })
        .refine((d) => d.newPassword === d.confirmPassword, { path: ["confirmPassword"], message: "La confirmation ne correspond pas au nouveau mot de passe." })
        .refine((d) => !hasPassword || d.newPassword !== d.currentPassword, { path: ["newPassword"], message: "Le nouveau mot de passe doit être différent de l’actuel." }),
      raw,
    );
    if (hasPassword && !(await verifyPassword(data.currentPassword, ctx.user.password))) {
      throw new HttpError(400, "Mot de passe actuel incorrect.");
    }
    await prisma.user.update({ where: { id: ctx.user.id }, data: { password: await hashPassword(data.newPassword) } });
    // Un mot de passe changé ferme toutes les autres sessions ouvertes.
    await revokeOtherTokens(ctx.user.id, ctx.tokenId);
    sendPasswordChangedEmail(ctx.user, requestInfo(ctx));
    return { ok: true };
  }, { auth: true, limit: [6, 60, "sensitive"] });

  /* Confirmation de l'adresse e-mail ---------------------------------------- */

  r.post("/email/verify", async (ctx) => {
    const data = validate(z.object({ token: z.string().min(20, "Lien de confirmation invalide.").max(1000) }), await ctx.body());
    const claim = readEmailVerificationToken(data.token);
    const user = claim ? await prisma.user.findUnique({ where: { id: claim.userId } }) : null;
    // L'adresse doit être celle pour laquelle le lien a été émis.
    if (!user || user.email !== claim.email) {
      throw new HttpError(422, "Ce lien de confirmation est invalide ou a expiré. Demandez-en un nouveau depuis votre espace.");
    }
    if (!user.emailVerifiedAt) {
      await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
      await audit(ctx, "user.email_verified", { entityType: "user", entityId: user.id, summary: `Adresse e-mail confirmée : ${user.email}` });
    }
    return { ok: true, email: user.email, message: "Adresse e-mail confirmée. Merci !" };
  }, { limit: [20, 300, "verify-email"] });

  r.post("/email/resend", async (ctx) => {
    if (ctx.user.emailVerifiedAt) return { ok: true, alreadyVerified: true, message: "Votre adresse e-mail est déjà confirmée." };
    await sendEmailVerification(ctx.user);
    return { ok: true, message: `Un nouveau lien de confirmation a été envoyé à ${ctx.user.email}.` };
  }, { auth: true, limit: [3, 600, "resend-verification"] });
}

