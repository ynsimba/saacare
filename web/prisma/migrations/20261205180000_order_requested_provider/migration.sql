-- Prestataire souhaité par le client (la commande reste à assigner par l’équipe).
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "requested_provider_id" INTEGER;
