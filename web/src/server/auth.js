import { createHash, timingSafeEqual } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./db.js";
import { HttpError } from "./http.js";
import { randomToken } from "./util.js";

const TOKENABLE_TYPE = "App\\Models\\User";
const TOKEN_TTL_DAYS = Number(process.env.TOKEN_TTL_DAYS || 60);

/* Mots de passe -------------------------------------------------------- */

export async function hashPassword(plain) {
  return bcrypt.hash(plain, 12);
}

/** Vérifie un mot de passe ; accepte les empreintes `$2y$` héritées de Laravel. */
export async function verifyPassword(plain, hash) {
  if (!hash || !plain) return false;
  const normalized = hash.startsWith("$2y$") ? `$2b$${hash.slice(4)}` : hash;
  try {
    return await bcrypt.compare(plain, normalized);
  } catch {
    return false;
  }
}

/* Jetons (format Sanctum « id|secret ») -------------------------------- */

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

export async function issueToken(userId, name = "spa") {
  const secret = randomToken(20);
  const expiresAt = TOKEN_TTL_DAYS > 0 ? new Date(Date.now() + TOKEN_TTL_DAYS * 86_400_000) : null;
  const row = await prisma.accessToken.create({
    data: {
      tokenableType: TOKENABLE_TYPE,
      tokenableId: userId,
      name,
      token: sha256(secret),
      abilities: '["*"]',
      expiresAt,
    },
  });
  return { plainText: `${row.id}|${secret}`, id: row.id };
}

function bearer(request) {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/** Retourne `{ user, tokenId }` ou null si le jeton est absent, invalide ou expiré. */
export async function authenticate(request) {
  const raw = bearer(request);
  if (!raw) return null;
  const sep = raw.indexOf("|");
  if (sep < 1) return null;
  const id = Number(raw.slice(0, sep));
  const secret = raw.slice(sep + 1);
  if (!Number.isInteger(id) || !secret) return null;

  const row = await prisma.accessToken.findUnique({
    where: { id },
    include: { user: { include: { providerProfile: true } } },
  });
  if (!row || row.tokenableType !== TOKENABLE_TYPE || !row.user) return null;

  const expected = Buffer.from(row.token, "hex");
  const given = Buffer.from(sha256(secret), "hex");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (row.expiresAt && row.expiresAt.getTime() < Date.now()) return null;

  // Horodatage d'usage, au plus une fois par minute pour ménager MySQL.
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    prisma.accessToken.update({ where: { id }, data: { lastUsedAt: new Date() } }).catch(() => {});
  }
  return { user: row.user, tokenId: row.id };
}

export async function revokeToken(tokenId) {
  await prisma.accessToken.deleteMany({ where: { id: tokenId } });
}

export async function revokeOtherTokens(userId, keepTokenId) {
  await prisma.accessToken.deleteMany({
    where: { tokenableId: userId, tokenableType: TOKENABLE_TYPE, ...(keepTokenId ? { id: { not: keepTokenId } } : {}) },
  });
}

/** Sessions ouvertes (jetons) d'un utilisateur, sans jamais exposer le jeton. */
export async function listSessions(userId, currentTokenId = null) {
  const rows = await prisma.accessToken.findMany({
    where: { tokenableId: userId, tokenableType: TOKENABLE_TYPE, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    orderBy: [{ lastUsedAt: { sort: "desc", nulls: "last" } }, { id: "desc" }],
    select: { id: true, name: true, lastUsedAt: true, createdAt: true, expiresAt: true },
  });
  return rows.map((t) => ({
    id: t.id,
    device: t.name === "mobile" ? "Application mobile" : "Navigateur web",
    lastUsedAt: t.lastUsedAt,
    createdAt: t.createdAt,
    expiresAt: t.expiresAt,
    current: t.id === currentTokenId,
  }));
}

/* Garde-fous de rôle ---------------------------------------------------- */

export function requireRole(ctx, ...roles) {
  if (!ctx.user || !roles.includes(ctx.user.role)) {
    throw new HttpError(403, "Accès non autorisé pour ce rôle.");
  }
}

export function requireSuperAdmin(ctx) {
  if (!ctx.user || ctx.user.role !== "admin" || !ctx.user.isSuperAdmin) {
    throw new HttpError(403, "Accès réservé au super-administrateur.");
  }
}
