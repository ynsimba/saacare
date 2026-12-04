import { prisma } from "./db.js";
import { notify } from "./notify.js";
import { commissionPercent } from "./settings.js";
import { formatCdf, randomCode } from "./util.js";

/**
 * Crée le versement « à verser » d'une mission terminée (une seule fois par
 * commande). Le net = montant convenu avec le prestataire − commission SaaCare.
 * Le prix facturé au client (order.amount) n'entre jamais dans ce calcul.
 * Sans montant convenu, rien n'est créé :
 * l'admin pourra saisir le versement à la main depuis le back-office.
 */
export async function createPayoutForCompletedOrder(order, tx = prisma) {
  const base = order.providerAmount ?? 0;
  if (!order.providerProfileId || !base) return null;
  const existing = await tx.providerPayout.findFirst({
    where: { orderId: order.id, status: { not: "annule" } },
  });
  if (existing) return existing;

  const rate = await commissionPercent();
  const commission = Math.round((base * rate) / 100);
  const profile = await tx.providerProfile.findUnique({ where: { id: order.providerProfileId } });

  const created = await tx.providerPayout.create({
    data: {
      reference: `VRS-${randomCode(8)}`,
      providerProfileId: order.providerProfileId,
      orderId: order.id,
      grossAmount: base,
      commission,
      amount: Math.max(0, base - commission),
      method: profile?.payoutMethod || "mobile_money",
      status: "a_verser",
    },
  });

  if (profile?.userId) {
    await notify(profile.userId, {
      title: "Gain en attente de versement",
      body: `Mission ${order.reference} terminée : ${formatCdf(created.amount)} vous seront versés par SaaCare.`,
      type: "payout",
      link: "/prestataire/gains",
    });
  }
  return created;
}
