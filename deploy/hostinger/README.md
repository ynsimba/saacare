# Déploiement Hostinger (Node.js) — www.saacare.com

Le site public, les espaces client / prestataire, le back-office **et** l’API
sont une seule application Next.js (dossier `web/`). Elle tourne comme
application **Node.js** (offres Hostinger Business / Cloud ou VPS). La base est
**Lakebase Postgres sur Neon** (projet lié dans `.neon`, branche `production`).

| URL | Rôle |
|-----|------|
| https://www.saacare.com/* | Application Next.js (site + espaces + back-office) |
| https://www.saacare.com/api/* | API (utilisée aussi par l’app mobile) |
| https://saacare.com/*, https://app.saacare.com/* | Redirection 301 → www (voir `app-redirect.htaccess`) |

## Procédure actuelle (hébergement mutualisé Hostinger)

L’application Node.js hPanel est rattachée à **app.saacare.com** (hPanel refuse un domaine
principal qui a des sous-domaines) ; **www.saacare.com** sert la même application.

1. `bash deploy/hostinger/build-package.sh` : compile en local (le mutualisé ne peut pas
   compiler Next.js) et produit `deploy/hostinger/saacare-web.zip` (< 10 Mo).
2. hPanel › Sites web › app.saacare.com › Déploiements › Redéployer › *Importer de nouveaux
   fichiers* › le zip › *Enregistrer et redéployer*. Hostinger ne fait que `npm install` +
   `prisma generate` et publie `.next/standalone`.
3. Variables d’environnement : dans le même écran (hPanel les écrit dans
   `~/domains/app.saacare.com/hbuilds/config/.env`).

Câblage de www (fait une fois, hors hPanel) :

- `~/domains/saacare.com/public_html/.htaccess` : directives Passenger vers
  `~/domains/app.saacare.com/hbuilds/current/nodejs` (+ redirections HTTPS et saacare.com → www).
- `~/saacare-www-env.cjs` (chargé via `NODE_OPTIONS=--require`) : charge le `.env` ci-dessus,
  que l’hébergeur n’injecte que dans le vhost app.saacare.com.
- `public_html/api/.htaccess` : l’ancienne API Laravel ne répond plus que sur api.saacare.com.
- Ancien site React supprimé du serveur (source dans l’historique git, commit `cc95fe2`).
- app.saacare.com redirige vers www (règle `has: host` dans `web/next.config.mjs`, sauf `/api`).

## 1. Base de données (Neon)

Récupérez les deux URL de la branche `production` (`neon env pull`, ou console Neon →
*Connect*) :

- `DATABASE_URL` : URL **poolée** (hôte `-pooler`) — à donner à l'application ;
- `DATABASE_URL_UNPOOLED` : URL **directe** — pour les migrations.

```bash
cd web
DATABASE_URL_UNPOOLED="postgresql://…" npx prisma migrate deploy
```

## 2. Construire

```bash
npm ci
npm run build                # prisma generate + next build (sortie « standalone »)
cp -r web/public web/.next/standalone/web/public
cp -r web/.next/static web/.next/standalone/web/.next/static
```

Le dossier `web/.next/standalone/` est autonome (il contient ses `node_modules`).

## 3. Mettre en ligne

hPanel → *Sites web → Node.js* (ou VPS avec PM2) :

- Dossier de l’application : le contenu de `web/.next/standalone/`
- Fichier de démarrage : `web/server.js`
- Version de Node : 22 ou plus
- Variables d’environnement : celles de `web/.env.example`, notamment
  `DATABASE_URL` (poolée), `DATABASE_URL_UNPOOLED`, `APP_URL=https://www.saacare.com`,
  `CORS_ORIGINS=capacitor://localhost,https://localhost`, `SMTP_*`.

Sur VPS : `PORT=3000 node web/server.js` derrière Nginx, ou
`pm2 start web/server.js --name saacare`.

## 4. Application mobile

Construisez l’app avec `NEXT_PUBLIC_API_BASE=https://www.saacare.com`
(voir `mobile/README.md`).

- App web (PWA) : `rsync -az --delete --exclude .htaccess --exclude telechargement mobile/out/ <ssh>:domains/saacare.com/public_html/m/`.
- APK Android signé (`gradlew assembleRelease`, clé dans `~/.saacare/android/`) :
  copiez `mobile/android/app/build/outputs/apk/release/app-release.apk` vers
  `public_html/m/telechargement/saacare.apk` → https://m.saacare.com/telechargement/saacare.apk
  (lien « Télécharger version Android » du pied de page). Il n’est pas dans le zip du site (limite de 10 Mo).
- Après chaque mise en ligne : hPanel › CDN › « Vider le cache » pour saacare.com et m.saacare.com.
