-- Exécuté au premier démarrage du conteneur MySQL (docker compose).
-- Base « fantôme » requise par `prisma migrate dev`.
CREATE DATABASE IF NOT EXISTS saacare_shadow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON saacare_shadow.* TO 'saacare'@'%';
FLUSH PRIVILEGES;
