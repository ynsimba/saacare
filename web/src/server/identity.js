import { prisma } from "./db.js";
import { randomCode } from "./util.js";

const DOMAIN_PREFIX = { "kids-care": "KC", wale: "WL", home: "HM", driver: "DR" };

const pad4 = (n) => String(Math.max(1, n)).padStart(4, "0");
const yy = () => String(new Date().getUTCFullYear()).slice(-2);
const mmYYYY = (d) => `${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;

async function uniqueValue(field, base, makeCandidate, selfId) {
  const clash = await prisma.providerProfile.findFirst({ where: { [field]: base, id: { not: selfId } }, select: { id: true } });
  if (!clash) return base;
  for (;;) {
    const candidate = makeCandidate();
    const taken = await prisma.providerProfile.findFirst({ where: { [field]: candidate }, select: { id: true } });
    if (!taken) return candidate;
  }
}

/**
 * Attribue la référence publique (SAA-XX-0000) et, une fois le profil
 * approuvé, le sceau SaaTrust (ST-AA-0000). Idempotent.
 */
export async function ensureProviderIdentity(profile) {
  const data = {};
  if (!profile.reference) {
    const prefix = DOMAIN_PREFIX[profile.domain] ?? "SC";
    data.reference = await uniqueValue(
      "reference",
      `SAA-${prefix}-${pad4(profile.id)}`,
      () => `SAA-${prefix}-${randomCode(4)}`,
      profile.id,
    );
  }
  if (!profile.seal && profile.status === "approved") {
    const year = yy();
    data.seal = await uniqueValue("seal", `ST-${year}-${pad4(profile.id)}`, () => `ST-${year}-${randomCode(4)}`, profile.id);
  }
  if (Object.keys(data).length === 0) return profile;

  const now = new Date();
  if (!profile.verifiedAt && profile.status === "approved") data.verifiedAt = mmYYYY(now);
  if (!profile.nextCheck && profile.status === "approved") {
    data.nextCheck = mmYYYY(new Date(Date.UTC(now.getUTCFullYear() + 1, now.getUTCMonth(), 1)));
  }
  if (!profile.level) data.level = "Vérifié";

  const updated = await prisma.providerProfile.update({ where: { id: profile.id }, data });
  return { ...profile, ...updated };
}

/** Initiales « PN » à partir d'un prénom et d'un nom. */
export function initialsOf(first, last, fallback = "") {
  const a = (first || fallback || "").trim().charAt(0);
  const b = (last || fallback || "").trim().charAt(0);
  return `${a}${b}`.toUpperCase();
}
