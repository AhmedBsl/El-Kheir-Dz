# El-Khair DZ — منصة الخير

**Écosystème algérien de dons médicaux vérifiés** — livré en trois produits synchronisés :

| Produit | Technologie | Emplacement |
| --- | --- | --- |
| 🌐 **Application web responsive** | Next.js 16 (App Router), TypeScript, Tailwind CSS v4, UI kit shadcn-style, PostgreSQL (Drizzle ORM) | `src/` |
| 📱 **Application mobile installable (PWA / TWA)** | `manifest.webmanifest`, service worker offline, notifications Web Push (VAPID), bannière d'installation, navigation basse mobile | `public/`, `android-twa/` |
| 🧩 **Extension Chrome (Manifest V3)** | Ticker d'urgences en direct, badge compteur, alertes 90 %+, paiement 1 clic, partage WhatsApp / Facebook | `chrome-extension/` |

> **Principe fondateur — Trust Gate administratif** : aucun dossier n'est visible du public, de la
> boutique, de l'API `/api/patients` ou de l'extension tant qu'un administrateur ne l'a pas vérifié
> et activé (`ACTIVE`). Les dons sont bloqués avant activation.

---

## 1. Fonctionnalités

### 1.1 Portail de confiance administrateur (activation obligatoire)
- Statuts stricts : `PENDING_REVIEW`, `CHANGES_REQUESTED`, `ACTIVE`, `REJECTED`, `COMPLETED`.
- Tout nouveau dossier arrive en `PENDING_REVIEW` ; il est **invisible** (y compris par URL directe)
  sauf pour son propriétaire et les administrateurs.
- Tableau de bord patient en attente : tracker d'avancement, téléversement des documents manquants.
- **Bureau de vérification admin** (`/dashboard/admin/pending` → `/dashboard/admin/cases/[id]`) :
  - badge temps réel dans la navbar (nombre de dossiers en attente) ;
  - inspection des photos / ordonnances / devis / bilans, caviardage (`redacted`) et floutage ;
  - rédaction du **« Résumé d'évaluation médicale de la plateforme »** ;
  - définition de l'**objectif vérifié en DZD** et de la ventilation des coûts ;
  - actions : **Vérifier & activer sur la boutique** (`ACTIVE`, `activatedAt`, notification du
    patient, publication site + extension), **Demander des documents**, **Rejeter**,
    **Désactiver / mettre en pause**, **Clôturer** (→ histoires de réussite).

### 1.2 Authentification multi-rôles
- E-mail **ou** téléphone algérien (`+213…`), rôles `DONOR`, `PATIENT`, `ADMIN`.
- Sessions en base (cookie `ek_session` httpOnly), mots de passe hachés bcrypt.

### 1.3 Espace donateur (`/dashboard/donor`)
- Portefeuille d'impact (total donné, projets soutenus, Fonds Général), badges,
  historique des dons avec **reçus bilingues A4 imprimables** (`/receipt/[paymentId]`),
  suivi de transparence du Fonds Général, dossiers sauvegardés.

### 1.4 Espace patient (`/dashboard/patient`)
- Assistant guidé en étapes (`/dashboard/patient/wizard`) : identité du patient, 58 wilayas,
  spécialités, hôpital, objectif DZD, ventilation des coûts ;
- Téléversements (photos, ordonnances, devis, bilans) avec **outil de floutage du visage intégré** ;
- Suivi de vérification et de collecte (barre de progression, statut des versements) ;
- Mises à jour de rétablissement et **mots de remerciement** ;
- Upload de documents manquants si l'admin demande des compléments.

### 1.5 Centre de contrôle admin (`/dashboard/admin`)
- **File d'attente** (`/dashboard/admin/pending`), **tous les dossiers** avec recherche/filtre
  (`/dashboard/admin/cases`), **bureau de vérification** (`/dashboard/admin/cases/[id]`).
- **Fonds Général — Auto-Distributeur (صندوق التكافل العام)** (`/dashboard/admin/fund`) :
  solde non alloué, simulateur en direct, répartition en 1 clic :
  - *Répartition égale* (Split Equally),
  - *Pondérée par l'urgence* (Weight by Urgency — 24h ×3, Élevé ×2, Normal ×1),
  - *Compléter les presque financés* (Complete Almost-Funded ≥ 80 %) ;
  mise à jour des barres de progression, attribution proportionnelle aux donateurs, notifications.
- **Centre d'audit paiements & fraude** (`/dashboard/admin/payments`) :
  synchronisation des webhooks carte CIB / Edahabia (Chargily Pay / SATIM, mode sandbox intégré),
  approbation manuelle des reçus BaridiMob / CCP téléversés, rejet motivé.

### 1.6 Boutique solidaire (`/`)
- Catalogue **ACTIVE uniquement** (les `COMPLETED` alimentent l'onglet *Histoires de réussite*),
  recherche + filtres : 58 wilayas, spécialité, budget min/max, **Urgent 24h**, **Presque financé
  (≥ 80 %)**, **Nouvellement activé (14 jours)**, tri (récents, progression, urgence, objectif).
- Cartes façon produit (photo, badge d'urgence, barre de progression, montant restant, tampon
  « Vérifié par l'administration »).
- Page dossier (`/patients/[id]`) : galerie avec zoom, **ventilation officielle des coûts**,
  tampon de vérification, chronologie d'urgence, mur des donateurs et **flux d'encouragement**
  (option « متبرع مجهول / Anonyme »), mises à jour de rétablissement, bouton de don direct.

### 1.7 Paiement double (checkout)
- **Don direct** à un patient `ACTIVE` ou **don au Fonds Général** avec simulateur de répartition
  en direct (`/api/pool/preview`).
- **CIB / Edahabia** : formulaire carte (sandbox de démonstration intégré, ou redirection Chargily
  Pay si configuré) → page `/checkout/[paymentId]`.
- **BaridiMob / CCP** : onglet hors-ligne avec coordonnées RIP / CCP copiables et **upload du reçu**
  (capture) pour validation manuelle par l'admin.
- **Calculateur de Zakat algérien** interactif (or, argent, nisab, 2,5 %) avec don 1 clic vers les
  patients urgents ou le Fonds.

### 1.8 Guide & comparateur (`/how-it-works`)
- Parcours visuel interactif (vérification → collecte → versement → rétablissement).
- Annuaire comparatif recherchable : Sahem KSrelief, YallaGive, ICO UAE, Beit Al Khair,
  Misr El Kheir, Ensany, LaunchGood, Islamic Relief, GlobalGood, GoFundMe.

### 1.9 PWA, mobile & extension
- `public/manifest.webmanifest`, `public/sw.js` (cache shell, page hors ligne `public/offline.html`,
  Web Push `push` / `notificationclick`), bannière d'installation (`InstallBanner`),
  navigation basse mobile (Boutique, Urgent, Don Fonds, Mon compte, Télécharger).
- Page `/download` : hub de téléchargement avec **QR codes** (site + extension), guide Android,
  guide iOS « Ajouter à l'écran d'accueil », zip de l'extension.
- Guide technique Android TWA : `/android-twa` + dossier `android-twa/`.
- Extension Chrome `chrome-extension/` (voir `chrome-extension/README.md`) :
  ticker EN DIRECT des urgences `ACTIVE` avec progression DZD, badge compteur, notifications
  90 %+, paiement 1 clic CIB / Edahabia (`?donate=1#donate`), partage WhatsApp / Facebook / copie.

### 1.10 Internationalisation & design
- Bilingue **Arabe (RTL)** / **Français (LTR)** : sélecteur de langue (cookie `ek_lang`), thème
  clair / sombre (next-themes).
- Toutes les sommes en **dinar algérien (DA / دج)** avec barres de progression, pourcentage et
  restant. Palette émeraude / blanc / ardoise / or, tampons « Vérifié par l'administration ».
- Mobile-first, navigation basse type application.

---

## 2. Démarrage rapide

Prérequis : **Node.js 20+** (testé sur Node 24) et npm.

```bash
# 1. Installer les dépendances
npm install

# 2. Créer la base (PGlite embarquée dans ./.data/pglite) et la peupler
#    → génère aussi les clés VAPID dans .env.local si absentes
npm run db:setup

# 3. (Optionnel) régénérer icônes PWA/extension + zip de l'extension
npm run assets

# 4. Lancer en développement
npm run dev
# → http://localhost:3000
```

Production :

```bash
npm run build
npm start
```

### Comptes de démonstration

| Rôle | E-mail | Mot de passe |
| --- | --- | --- |
| **Admin** | `admin@elkhair-dz.app` | `Admin@2026` |
| **Donateur** | `amine.donor@elkhair-dz.app` | `Donor@2026` |
| **Patient (famille Mansouri)** | `famille.mansouri@elkhair-dz.app` | `Patient@2026` |

Autres donateurs de démo : `yasmine.haddad@`, `karim.bensalem@`, `samira.loucif@` (mot de passe
`Donor@2026`). Autres familles : `famille.khelifi@`, `famille.belaid@`, `famille.benali@`, … (mot de
passe `Patient@2026`). Les comptes se connectent aussi par téléphone (`+213…`).

### Données d'exemple créées par le seed

- **19 comptes** : 1 admin, 4 donateurs, 14 familles.
- **14 dossiers** : 8 `ACTIVE` (dont 3 urgences 24h), 1 `COMPLETED` (histoire de réussite),
  3 `PENDING_REVIEW` (file d'attente admin), 1 `CHANGES_REQUESTED`, 1 `REJECTED`.
- **49 paiements** : CIB / Edahabia (sandbox), BaridiMob / CCP (preuve manuelle), dons anonymes,
  dons Zakat, **3 preuves en attente** à approuver dans le centre d'audit, 1 rejeté dans l'historique.
- **Fonds Général** : 90 000 DA collectés, **20 000 DA déjà répartis** (8 × 2 500 DA), solde 70 000 DA.
- Versements (payouts), dossiers sauvegardés, messages d'encouragement, mises à jour, notifications.

---

## 3. Variables d'environnement

Copier `.env.example` vers `.env.local`. Tout fonctionne sans configuration externe grâce à
PGlite + stockage local. `.env.local` est généré/mis à jour par `npm run db:setup` (URL de base,
stockage, clés VAPID).

| Variable | Rôle |
| --- | --- |
| `APP_URL`, `NEXT_PUBLIC_APP_URL` | URL publique de l'application (reçus, QR, extension, redirections) |
| `DATABASE_URL` | PostgreSQL externe (Neon, Supabase…). Vide → **PGlite** embarqué dans `./.data/pglite` (ou en mémoire sur hébergement serverless) |
| `PGLITE_DATA_DIR` | Dossier PGlite alternatif (`memory://` force le moteur en mémoire) |
| `AUTO_SEED` | `false` désactive le chargement automatique des données de démonstration sur une base vide |
| `STORAGE_DRIVER` | `local` (défaut, `./.data/uploads` servi par `/api/files/...`) ou `cloudinary` |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Stockage Cloudinary |
| `UPLOAD_DIR` | Dossier d'uploads local alternatif |
| `CHARGILY_SECRET_KEY`, `CHARGILY_WEBHOOK_SECRET` | Paiements CIB / Edahabia réels via Chargily Pay (sinon sandbox) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Connexion / inscription avec Google (OAuth 2.0). Redirect URI autorisée : `${APP_URL}/api/auth/google/callback` |
| `GOOGLE_REDIRECT_URI` | Optionnel — force l'URL de callback si elle diffère de `${APP_URL}/api/auth/google/callback` |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Notifications Web Push (générées par le seed) |

### Connexion avec Google (OAuth 2.0)

1. Console Google Cloud → **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**.
2. Authorized redirect URIs : `http://localhost:3000/api/auth/google/callback` (local) et `https://votre-domaine/api/auth/google/callback` (production).
3. Renseigner `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` dans `.env.local`, puis redémarrer.
4. Le bouton « Continuer avec Google » apparaît sur `/login` et `/register` ; le compte est créé automatiquement (rôle donateur, ou patient si l'inscription est faite depuis l'onglet patient).

### Déploiement Netlify (serverless)

Le dépôt est prêt pour Netlify (runtime Next.js / OpenNext, aucune configuration supplémentaire) :

1. Netlify → **Add new site → Import an existing project** → sélectionner le dépôt GitHub
   (`AhmedBsl/El-Kheir-Dz`). Build : `npm run build` (détecté automatiquement). Node 20+.
2. Variables d'environnement (Site configuration → Environment variables) :
   - `APP_URL` et `NEXT_PUBLIC_APP_URL` = `https://el-kheir-dz.netlify.app` (ou votre domaine) ;
   - **`DATABASE_URL`** = chaîne de connexion PostgreSQL (Neon, Supabase…) — **obligatoire pour
     des données persistantes et partagées**. Au premier démarrage, les migrations sont
     appliquées automatiquement et la base vide reçoit les données de démonstration
     (`AUTO_SEED=false` pour les désactiver) ;
   - `STORAGE_DRIVER=cloudinary` + `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
     `CLOUDINARY_API_SECRET` pour des téléversements persistants (sinon les fichiers vont dans
     `/tmp`, éphémère) ;
   - `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (optionnel) avec l'URI de redirection
     `https://el-kheir-dz.netlify.app/api/auth/google/callback`.
3. Sans `DATABASE_URL`, le déploiement fonctionne quand même en mode démo : le système de
   fichiers serverless étant en lecture seule, l'application bascule automatiquement sur une
   base **PGlite en mémoire** initialisée à partir d'un snapshot pré-migré et pré-peuplé
   (`src/db/demo-data.tar.gz`, chargé en ~1 s pour rester sous le timeout des fonctions).
   Les données sont alors propres à chaque instance et réinitialisées au recyclage de la
   fonction — parfait pour une démo, pas pour de vrais dons.
4. Le dossier `drizzle/`, le snapshot et le moteur PGlite sont inclus dans chaque fonction
   serverless via `outputFileTracingIncludes` (`next.config.ts`). Après une modification du
   schéma ou du seed : `npm run db:generate && npm run db:embed && npm run db:snapshot` pour
   régénérer migrations embarquées et snapshot de démo.

---

## 4. Architecture

```
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Boutique solidaire (ACTIVE) + onglet histoires de réussite
│   │   ├── patients/[id]/           # Fiche patient (galerie, coûts, dons, messages, MAJ)
│   │   ├── how-it-works/            # Guide visuel + comparateur
│   │   ├── download/                # Hub PWA / Android / iOS / extension + QR codes
│   │   ├── android-twa/             # Guide TWA / Play Store
│   │   ├── login/, register/        # Authentification
│   │   ├── checkout/[paymentId]/    # Paiement carte (sandbox / Chargily)
│   │   ├── receipt/[paymentId]/     # Reçu bilingue imprimable
│   │   ├── dashboard/
│   │   │   ├── donor/               # Espace donateur
│   │   │   ├── patient/             # Espace patient + wizard/
│   │   │   └── admin/               # Vue d'ensemble, pending, cases, cases/[id], fund, payments
│   │   └── api/                     # Routes REST (voir ci-dessous)
│   ├── components/                  # UI kit (ui/*), checkout, admin, patient, i18n, PWA…
│   ├── db/                          # Schéma Drizzle + adaptateur PGlite/pg + migrations auto
│   └── lib/                         # auth, i18n (fr/ar), format, catalog, cases, donations, fund, pool,
│                                    # storage, notifications, push, chargily, badges, wilayas, validation
├── drizzle/                         # Migrations SQL (0000_serious_nebula)
├── scripts/
│   ├── migrate.ts                   # Applique les migrations
│   ├── seed.ts                      # Données de démonstration + docs SVG + clés VAPID
│   ├── build-icons.ts               # Icônes PWA + extension (sharp, source vectorielle)
│   └── build-extension-zip.ts       # public/downloads/el-khair-dz-chrome-extension.zip
├── public/
│   ├── manifest.webmanifest, sw.js, offline.html
│   ├── icons/                       # icônes PWA + logo.svg
│   ├── downloads/                   # zip de l'extension Chrome
│   ├── seed/                        # illustrations + documents SVG de démonstration
│   └── .well-known/assetlinks.json  # Digital Asset Links (TWA)
├── chrome-extension/                # Extension Chrome MV3 complète (+ README)
└── android-twa/                     # twa-manifest.json + README Bubblewrap
```

### Modèle de données (Drizzle / PostgreSQL)

`users`, `sessions`, `cases`, `case_media`, `payments`, `messages`, `case_updates`,
`saved_cases`, `notifications`, `pool_distributions`, `pool_allocations`, `pool_shares`,
`payouts`, `push_subscriptions`.

- `cases.raisedAmount` est incrémenté à chaque paiement `DIRECT` confirmé et à chaque allocation
  du Fonds Général ; `verifiedTargetAmount ?? targetAmount` sert d'objectif.
- Les montants sont stockés en **entiers DZD**.
- PGlite (PostgreSQL compilé en WASM, persisté dans `./.data/pglite`) permet un démarrage sans
  serveur ; définir `DATABASE_URL` bascule automatiquement sur `pg` (Neon/Supabase).

### API REST (extraits)

| Méthode & route | Description |
| --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` | Authentification |
| `GET /api/cases`, `POST /api/cases`, `GET/PATCH /api/cases/[id]` | Dossiers (liste publique = `ACTIVE` uniquement) |
| `POST /api/cases/[id]/media`, `POST /api/cases/[id]/messages`, `POST /api/cases/[id]/updates`, `POST /api/cases/[id]/bookmark` | Médias, encouragements, mises à jour, favoris |
| `POST /api/uploads` | Téléversement (image/PDF ≤ 8 Mo) |
| `GET/POST /api/payments`, `GET /api/payments/[id]`, `POST /api/payments/[id]/sandbox`, `GET /api/payments/[id]/receipt` | Dons, checkout sandbox, reçu |
| `POST /api/webhooks/chargily` | Webhook signé Chargily Pay |
| `GET /api/pool/preview` | Simulation de répartition du Fonds Général |
| `POST /api/admin/pool/distribute` | Répartition automatique (EQUAL / URGENCY / ALMOST_FUNDED) |
| `POST /api/admin/cases/[id]/review` | Décision admin (SAVE, ACTIVATE, REQUEST_DOCS, REJECT, PAUSE, COMPLETE) |
| `POST /api/admin/cases/[id]/payouts` | Versements au patient |
| `GET /api/admin/payments/sync`, `POST /api/admin/payments/[id]/review` | Audit paiements (sync carte, approbation/rejet preuve) |
| `GET /api/admin/stats` | Statistiques admin |
| `GET /api/extension/feed` | Flux public **ACTIVE only** pour l'extension Chrome (CORS) |
| `GET /api/notifications`, `POST /api/notifications/read` | Notifications in-app |
| `GET /api/push/config`, `POST /api/push/subscribe` | Web Push (VAPID) |
| `GET /api/files/[...key]` | Fichiers du stockage local |

---

## 5. Extension Chrome & TWA

### Extension (Manifest V3)
```bash
npm run assets   # icônes + zip → public/downloads/el-khair-dz-chrome-extension.zip
```
Charger dans Chrome : `chrome://extensions` → *Mode développeur* → *Charger l'extension non
empaquetée* → dossier `chrome-extension/`. Détails, permissions et configuration du serveur :
[`chrome-extension/README.md`](chrome-extension/README.md).

### Application Android (TWA)
Voir [`android-twa/README.md`](android-twa/README.md) et la page `/android-twa` :
`bubblewrap init --manifest=https://votre-domaine/manifest.webmanifest`, puis
`bubblewrap build`. Renseigner l'empreinte SHA-256 dans `public/.well-known/assetlinks.json`.

---

## 6. Scripts npm

| Script | Effet |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js développement / production |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run db:generate` | Générer une migration Drizzle après modification du schéma |
| `npm run db:embed` | Régénérer `src/db/embedded-migrations.ts` à partir de `drizzle/` |
| `npm run db:snapshot` | Régénérer le snapshot démo `src/db/demo-data.tar.gz` (PGlite en mémoire) |
| `npm run db:migrate` | Appliquer les migrations (`scripts/migrate.ts`) |
| `npm run db:seed` | Peupler la base (`scripts/seed.ts`, idempotent) |
| `npm run db:setup` | Migration + seed |
| `npm run assets:icons` | Générer les icônes PWA et extension |
| `npm run assets:extension` | Construire le zip de l'extension |
| `npm run assets` | Icônes + zip |

---

## 7. Notes

- **Réinitialiser la base** : supprimer `./.data/pglite` puis relancer `npm run db:setup`.
  En PGlite, un seul processus peut ouvrir le dossier : arrêtez `next dev`/`next start` avant
  `db:setup`.
- **Paiements** : sans `CHARGILY_*`, les cartes CIB / Edahabia utilisent le sandbox intégré
  (`/checkout/[paymentId]`). Les reçus BaridiMob / CCP sont validés manuellement dans
  `/dashboard/admin/payments`.
- **Coordonnées de démonstration** (RIP, CCP, prix du Zakat) : `src/lib/catalog.ts` (`PAYMENT_INFO`,
  `ZAKAT`) — à remplacer par les valeurs réelles avant mise en production.
- **Reçus** : numérotation séquentielle `EK-R-<année>-<00001>` attribuée à la confirmation du paiement.
