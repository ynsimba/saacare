-- Photo de profil publique du prestataire (vitrine, app, back-office).
ALTER TABLE "provider_profiles" ADD COLUMN IF NOT EXISTS "avatar" TEXT;
