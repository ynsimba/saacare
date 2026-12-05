import { prisma } from "./db.js";

/** Clés modifiables depuis le back-office. */
export const EDITABLE_SETTINGS = [
  "mobile_money_number",
  "support_email",
  "support_phone",
  "company_name",
  "commission_percent",
  "currency",
  "usd_rate",
];

export const DEFAULT_SETTINGS = {
  // Devise d'affichage : les montants restent stockés en francs congolais (CDF).
  currency: "CDF",
  usd_rate: "2800",
  mobile_money_number: "+243816483538",
  support_email: "hello@saacare.com",
  support_phone: "+243 816 483 538",
  company_name: "SaaCare",
  commission_percent: String(process.env.DEFAULT_COMMISSION_PERCENT || 15),
};

let cache = null;
let cacheAt = 0;
const TTL = 300_000;

export async function allSettings() {
  if (cache && Date.now() - cacheAt < TTL) return cache;
  const rows = await prisma.platformSetting.findMany();
  const values = { ...DEFAULT_SETTINGS };
  for (const row of rows) values[row.key] = row.value;
  cache = values;
  cacheAt = Date.now();
  return values;
}

export async function getSetting(key, fallback = null) {
  const all = await allSettings();
  return key in all ? all[key] : fallback;
}

export async function setSettings(pairs) {
  for (const [key, value] of Object.entries(pairs)) {
    await prisma.platformSetting.upsert({
      where: { key },
      update: { value: value === null || value === undefined ? null : String(value) },
      create: { key, value: value === null || value === undefined ? null : String(value) },
    });
  }
  cache = null;
}

export async function paymentInstructions() {
  const s = await allSettings();
  return {
    mobileMoneyNumber: String(s.mobile_money_number ?? ""),
    supportPhone: String(s.support_phone ?? ""),
    supportEmail: String(s.support_email ?? ""),
    companyName: String(s.company_name ?? "SaaCare"),
  };
}

/** Commission SaaCare (en %, bornée entre 0 et 90). */
export async function commissionPercent() {
  const raw = Number(await getSetting("commission_percent", DEFAULT_SETTINGS.commission_percent));
  if (!Number.isFinite(raw)) return 15;
  return Math.min(90, Math.max(0, raw));
}
