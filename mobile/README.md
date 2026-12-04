# SaaCare — application mobile (Android / iOS)

Application native des **clients** et des **prestataires** : Next.js exporté en
fichiers statiques (`out/`), empaqueté par **Capacitor 9**. Toutes les données
passent par l’API de l’application `web/` (jeton Bearer stocké avec
`@capacitor/preferences`).

| Clients | Prestataires |
|---------|--------------|
| Catalogue des services, commande en 3 étapes (service → besoin → prestataire au choix) | Offres reçues : accepter / refuser |
| Commandes en cours et **historique** | Missions, itinéraire, appel / WhatsApp du client |
| Détail : étapes, prestataire en route (suivi en direct), appel / WhatsApp, annulation | « Je pars » → partage GPS → « Je suis arrivé » → **Terminer la mission** |
| **Avis** (note + commentaire) sur le prestataire après la mission | **Gains** : à recevoir, reçus, commission, compte de paiement |
| Alertes, profil | Avis reçus, alertes, profil |

Les comptes admin utilisent le back-office web. L’inscription prestataire (avec
pièces justificatives) se fait sur le site ; l’app ouvre le formulaire.

## Développer

```bash
# Terminal 1 — API (dossier web/)
npm run dev                                   # http://localhost:3000

# Terminal 2 — app mobile dans le navigateur
cp mobile/.env.example mobile/.env.local      # NEXT_PUBLIC_API_BASE=http://localhost:3000
npm run mobile:dev                            # http://localhost:3001
```

`web/.env` doit autoriser l’origine de l’app dans `CORS_ORIGINS`
(`http://localhost:3001` en dev, `capacitor://localhost` et `https://localhost`
pour iOS / Android).

## Construire l’app native

Prérequis : Android Studio (Android) ; Xcode (iOS, sur Mac).

```bash
cd mobile
# L’URL de l’API est figée dans le build : mettez celle du serveur.
echo 'NEXT_PUBLIC_API_BASE=https://www.saacare.com' > .env.local
npm run cap:sync          # next build + copie dans android/ et ios/
npm run cap:android       # ouvre Android Studio → Run / Build APK / Bundle
npm run cap:ios           # ouvre Xcode → Run / Archive
```

APK de test en ligne de commande : `cd android && ./gradlew assembleDebug`
→ `android/app/build/outputs/apk/debug/app-debug.apk`.

Tester sur émulateur Android contre l’API locale : utilisez
`NEXT_PUBLIC_API_BASE=http://10.0.2.2:3000`. La WebView Android étant servie en
`https://localhost`, un appel `http://` est bloqué (contenu mixte) : pour ce cas
seulement, ajoutez `"android": { "allowMixedContent": true }` dans
`capacitor.config.json`, ou exposez l’API en HTTPS (tunnel). Ne publiez pas l’app
avec ce réglage.

## Identité de l’application

- Identifiant : `cd.saacare.app` (`capacitor.config.json`)
- Icônes et écran de démarrage : placez une icône 1024×1024 et un splash 2732×2732
  dans `mobile/assets/`, puis `npx @capacitor/assets generate`.
- Permissions : localisation (partage du trajet, uniquement pendant une mission),
  vibration (retours haptiques).
