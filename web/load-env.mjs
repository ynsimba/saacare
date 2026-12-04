/**
 * Charge les variables d'environnement du dépôt (racine) puis celles de web/.
 *
 * `neon env pull` / `neon deploy` écrivent DATABASE_URL et DATABASE_URL_UNPOOLED
 * dans le .env.local de la racine du dépôt (là où se trouvent neon.ts et .neon).
 * Next.js ne lit que web/.env* : on charge donc aussi la racine. Une variable
 * déjà définie (hébergeur, CI) n'est jamais écrasée.
 */
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const here = dirname(fileURLToPath(import.meta.url));
const files = [
  resolve(here, "../.env.local"),
  resolve(here, "../.env"),
  resolve(here, ".env.local"),
  resolve(here, ".env"),
].filter(existsSync);

if (files.length) dotenv.config({ path: files, override: false, quiet: true });
