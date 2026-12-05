#!/usr/bin/env bash
# Construit deploy/hostinger/saacare-web.zip pour l'application Node.js Hostinger (www.saacare.com).
#
# L'hébergement mutualisé ne peut pas compiler Next.js (threads limités, connexions locales
# bloquées) : on compile ici, puis Hostinger ne fait que `npm install` + `npm run build`
# (= prisma generate) et publie le contenu de .next/standalone (qui doit donc contenir ses
# node_modules). Le zip doit rester sous 10 Mo pour l'import par le navigateur.
#
# Usage : bash deploy/hostinger/build-package.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/deploy/hostinger/saacare-web.zip"
WORK="$ROOT/deploy/hostinger/.build"
APP="$WORK/app"       # copie de web/ où l'on compile (garde son node_modules entre deux builds)
PKG="$WORK/package"   # contenu du zip
LIMIT=10485760

echo "==> Copie de web/"
mkdir -p "$APP"
rsync -a --delete \
  --exclude node_modules --exclude .next --exclude 'src/generated' \
  --exclude '.env' --exclude '.env.*' --exclude '*.log' \
  "$ROOT/web/" "$APP/"
cp "$ROOT/web/.env.example" "$APP/.env.example"

echo "==> Dépendances et compilation"
cd "$APP"
# Réinstalle quand package.json (ou le verrou, s'il existe) est plus récent que node_modules.
if [ ! -d node_modules ] || [ package.json -nt node_modules ] || { [ -f package-lock.json ] && [ package-lock.json -nt node_modules ]; }; then
  if [ -f package-lock.json ]; then npm ci --no-audit --no-fund; else npm install --no-audit --no-fund; fi
  touch node_modules
fi
npx prisma generate
NODE_ENV=production npx next build

S="$APP/.next/standalone"
[ -f "$S/server.js" ] || { echo "standalone introuvable : output 'standalone' manquant ?"; exit 1; }

echo "==> Préparation du serveur autonome"
rm -rf "$S/public" "$S/.next/static"
cp -R "$APP/public" "$S/public"
rm -f "$S"/public/hero*.png              # les pages utilisent les versions .jpg
# APK Android téléchargeable depuis le pied de page du site (/telechargement/saacare.apk).
# Version signée de publication (gradlew assembleRelease) ; à défaut, l'APK de test.
APK="$ROOT/mobile/android/app/build/outputs/apk/release/app-release.apk"
if [ ! -f "$APK" ]; then
  APK="$ROOT/mobile/android/app/build/outputs/apk/debug/app-debug.apk"
  [ -f "$APK" ] && echo "    ATTENTION : APK de test (debug) utilisé, pas la version signée."
fi
if [ -f "$APK" ]; then
  mkdir -p "$S/public/telechargement"
  cp "$APK" "$S/public/telechargement/saacare.apk"
  echo "    APK ajouté : public/telechargement/saacare.apk"
else
  echo "    (aucun APK compilé : le lien de téléchargement du pied de page sera vide)"
fi
cp -R "$APP/.next/static" "$S/.next/static"
rm -rf "$S/node_modules/sharp" "$S/node_modules/@img"   # images non optimisées (images.unoptimized)
find "$S" \( -name '*.map' -o -name '*.d.ts' -o -name '*.md' \) -type f -delete
find "$S" -name '.env*' -type f -delete

# Turbopack importe les paquets externes sous un nom haché (ex. @prisma/client-2c3a…) via des
# liens symboliques dans .next/node_modules, que l'extraction du zip ne conserve pas :
# on remet les vrais noms dans le code compilé.
if [ -d "$S/.next/node_modules" ]; then
  while IFS= read -r link; do
    hashed="${link#"$S/.next/node_modules/"}"
    real="$(readlink "$link" | sed -E 's#^(\.\./)+node_modules/##')"
    grep -rlF "$hashed" "$S/.next/server" | while IFS= read -r f; do
      HASHED="$hashed" REAL="$real" perl -pi -e 's/\Q$ENV{HASHED}\E/$ENV{REAL}/g' "$f"
    done
    echo "    $hashed -> $real"
  done < <(find "$S/.next/node_modules" -type l)
  rm -rf "$S/.next/node_modules"
fi

echo "==> Contenu du paquet"
rm -rf "$PKG" && mkdir -p "$PKG/.next"
for f in package.json package-lock.json prisma prisma.config.js load-env.mjs next.config.mjs \
         jsconfig.json postcss.config.mjs AGENTS.md .env.example; do
  [ -e "$APP/$f" ] && cp -R "$APP/$f" "$PKG/"
done
# .next racine : manifestes (détection Next.js) + standalone ; le reste fait doublon.
find "$APP/.next" -maxdepth 1 -type f -exec cp {} "$PKG/.next/" \;
cp -R "$APP/.next/standalone" "$PKG/.next/standalone"
# Sur Hostinger, « npm run build » ne fait que générer le client Prisma.
node -e '
  const fs = require("fs"); const p = process.argv[1];
  const pkg = JSON.parse(fs.readFileSync(p, "utf8"));
  pkg.scripts.build = "prisma generate";
  pkg.scripts["build:local"] = "prisma generate && next build";
  fs.writeFileSync(p, JSON.stringify(pkg, null, 2) + "\n");
' "$PKG/package.json"

echo "==> Archive"
rm -f "$OUT"
(cd "$PKG" && zip -qr -X -9 "$OUT" . -x '*.DS_Store')
if unzip -l "$OUT" | grep -qE '(^|/)\.env(\.local|\.production)?$'; then
  echo "ERREUR : un fichier .env se trouve dans l'archive"; rm -f "$OUT"; exit 1
fi
SIZE=$(stat -f %z "$OUT" 2>/dev/null || stat -c %s "$OUT")
echo "    $OUT ($((SIZE / 1024)) Ko)"
[ "$SIZE" -lt "$LIMIT" ] || echo "ATTENTION : plus de 10 Mo, l'import par le navigateur sera refusé."
echo "==> Prêt : hPanel › app › Déploiements › Redéployer › Importer de nouveaux fichiers."
