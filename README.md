# SaaCare

Plateforme de mise en relation avec des professionnels de confiance à domicile
(garde d’enfants, aide-ménagère, chauffeur, soutien scolaire…) à Kinshasa, RDC.

| Dossier | Contenu |
|---------|---------|
| [`web/`](web/) | **Next.js 16** : site public, espace client, espace prestataire, back-office admin **et API** (`/api/*`). Base **Lakebase Postgres (Neon)** via Prisma + node-postgres. |
| [`mobile/`](mobile/) | **Application native** (Android / iOS) : Next.js en export statique empaqueté avec **Capacitor**, branché sur l’API de `web/`. |
| [`neon.ts`](neon.ts), `.neon` | Configuration Neon (projet, branche `production`). |
| [`deploy/`](deploy/) | Guide de déploiement Hostinger. |

Connexion par **e-mail + mot de passe** uniquement (la connexion Google a été retirée ;
« Mot de passe oublié » envoie un lien de réinitialisation par e-mail).

## Démarrer en local

Prérequis : Node 22+, CLI Neon (`npm i -g neon`) connectée au compte (`neon login`).

```bash
npm install

# 1. Base Neon : récupère DATABASE_URL (poolée) et DATABASE_URL_UNPOOLED (directe)
neon env pull                            # écrit .env.local à la racine (lu par web/load-env.mjs)
#   …pour travailler sur une branche isolée : neon checkout dev --create

# 2. Configuration de l'app
cp web/.env.example web/.env             # SMTP, CORS, etc. (pas d'URL de base ici)

# 3. Schéma + données de démo
npm run db:deploy                        # prisma migrate deploy (connexion directe)
npm run db:seed

# 4. Lancer
npm run dev                              # http://localhost:3000
```

L'application interroge Postgres avec **node-postgres** (`@prisma/adapter-pg`) sur l'URL
**poolée** ; Prisma Migrate utilise l'URL **directe** (`prisma.config.js`).

Comptes démo (mot de passe `demo1234`) :

| E-mail | Rôle |
|--------|------|
| admin@saacare.cd | super-admin (back-office `/admin`) |
| client@saacare.cd | client (`/client`) |
| prestataire@saacare.cd | prestataire validé (`/prestataire`) |
| prestataire.pending@saacare.cd | prestataire en attente de validation |

## Fonctionnalités

**Client** (web et mobile) : catalogue et commande d’un service (avec choix
facultatif du prestataire), suivi de la commande et du trajet du prestataire,
historique, annulation, **avis noté** sur le prestataire une fois la mission terminée,
favoris, paiements, messages, notifications.

**Prestataire** (web et mobile) : offres de mission à **accepter / refuser**,
missions, partage de position pendant le trajet, **« Terminer la mission »**,
**suivi des versements** (à recevoir / reçus, commission déduite) et compte de
paiement (Mobile Money, virement, espèces), avis reçus, disponibilités, planning.

**Back-office** (`/admin`) : tableau de bord (encaissements, versements dus,
commission, note moyenne, activité 30 jours, commandes par statut), validation des
prestataires, commandes (assignation, montant, statut), missions en direct,
paiements clients, **versements prestataires**, **modération des avis**, grille
tarifaire, demandes et devis web, rendez-vous, paramètres (dont le **taux de
commission**) et, pour les super-admins : utilisateurs, journal de connexions,
comptabilité, statistiques, sauvegarde et purge des données.

### Cycle d’une mission et des paiements

1. Le client commande ; s’il a choisi un prestataire, celui-ci reçoit une **offre**
   (statut `proposee`), sinon l’admin l’assigne.
2. Le prestataire accepte (ou refuse : l’admin est prévenu).
3. Le prestataire termine la mission (ou l’admin passe la commande à `terminee`).
   Un **versement « à verser »** est créé : montant − commission (paramètre
   `commission_percent`, 15 % par défaut). Une mission terminée sans montant reçoit
   son versement dès que l’admin fixe le montant.
4. Le client est invité à **noter** le prestataire.
5. L’admin effectue le transfert (hors plateforme pour l’instant) puis marque le
   versement **« versé »** avec la référence de transaction : le prestataire est notifié.

## Scripts (racine)

```bash
npm run dev           # web en développement (port 3000)
npm run build         # build de production (sortie standalone)
npm run start         # serveur de production
npm run db:migrate    # prisma migrate dev (créer une migration)
npm run db:deploy     # prisma migrate deploy (production)
npm run db:seed       # données de démo
npm run mobile:dev    # app mobile dans le navigateur (port 3001)
npm run mobile:sync   # build mobile + copie dans les projets Android / iOS
```

## Reprendre les données de l’ancienne base MySQL

Le schéma Prisma reprend les noms de tables et de colonnes de l’ancienne API Laravel
(les hachages bcrypt `$2y$` restent acceptés). Pour copier les données d’une base MySQL
vers Neon : appliquez d’abord le schéma (`npm run db:deploy`), puis importez les tables
avec un outil comme [pgloader](https://pgloader.io/) en mode *data only*, et
réalignez les séquences (`SELECT setval(pg_get_serial_sequence('users','id'), max(id)) FROM users;`
pour chaque table).

## Déploiement

- Web + API : voir [`deploy/hostinger/README.md`](deploy/hostinger/README.md).
- Application mobile : voir [`mobile/README.md`](mobile/README.md).
