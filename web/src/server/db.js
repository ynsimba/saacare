import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";

/**
 * Client Prisma unique (réutilisé entre les rechargements à chaud en développement).
 *
 * Base : Lakebase Postgres sur Neon. L'application est un serveur Node.js
 * longue durée (Next.js « standalone »), donc on utilise node-postgres (`pg`)
 * avec un pool, branché sur l'URL **poolée** (`DATABASE_URL`, hôte `-pooler`).
 * Les migrations passent par l'URL directe (`DATABASE_URL_UNPOOLED`, voir
 * prisma.config.js).
 */
function createClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL manquant : lancez `neon env pull` à la racine du dépôt.");
  const adapter = new PrismaPg({
    // `sslmode=require` vaut déjà `verify-full` dans pg 8 : on l'écrit explicitement
    // (même sécurité, sans l'avertissement de dépréciation).
    connectionString: connectionString.replace(/sslmode=require\b/, "sslmode=verify-full"),
    max: Number(process.env.DB_POOL_SIZE || 10),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
  });
  return new PrismaClient({ adapter });
}

const globalForPrisma = globalThis;

/** Client réel, créé à la première requête (le build n'a donc pas besoin de DATABASE_URL). */
function client() {
  if (!globalForPrisma.__saacarePrisma) globalForPrisma.__saacarePrisma = createClient();
  return globalForPrisma.__saacarePrisma;
}

export const prisma = new Proxy(
  {},
  {
    get(_, prop) {
      const c = client();
      const value = Reflect.get(c, prop, c);
      return typeof value === "function" ? value.bind(c) : value;
    },
  },
);
