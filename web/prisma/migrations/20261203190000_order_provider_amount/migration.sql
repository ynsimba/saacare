-- Montant convenu avec le prestataire, distinct du prix facturé au client.
ALTER TABLE "orders" ADD COLUMN "provider_amount" INTEGER;

-- Commandes existantes déjà assignées et chiffrées : on reprend le montant actuel
-- pour que les versements déjà calculés restent cohérents.
UPDATE "orders" SET "provider_amount" = "amount" WHERE "provider_profile_id" IS NOT NULL AND "amount" > 0;
