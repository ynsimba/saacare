import "./load-env.mjs";
import { defineConfig } from "prisma/config";

// Migrations et introspection : connexion DIRECTE (sans PgBouncer), recommandée
// par Neon pour Prisma Migrate. L'application, elle, utilise DATABASE_URL (poolée).
const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.js",
  },
  datasource: { url },
});
