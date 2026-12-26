# El-Khair DZ — Application Android (TWA / Bubblewrap)

Ce dossier contient la configuration **Trusted Web Activity** permettant d'emballer la PWA
El-Khair DZ dans une application Android native publiable sur Google Play. L'application native
partage 100 % du code, des dossiers vérifiés et des paiements avec le site web.

| Élément | Valeur |
| --- | --- |
| Package Android | `dz.elkhair.app` |
| Nom affiché | `El-Khair DZ` (launcher) / `El-Khair DZ — منصة الخير` |
| Mode d'affichage | `standalone` (plein écran, sans barre d'URL) |
| Couleur de thème | `#047857` (émeraude) |
| Manifest PWA source | `https://elkhair-dz.app/manifest.webmanifest` |
| Service worker | `https://elkhair-dz.app/sw.js` |
| Notifications push | activées (Web Push / VAPID via le service worker) |
| Version | `1.0.0` (code `1`) |

> Avant publication, remplacez `elkhair-dz.app` par votre domaine réel dans
> `twa-manifest.json`, puis mettez à jour `host`, `webManifestUrl`, `iconUrl`, `maskableIconUrl`,
> `fullScopeUrl`, `shortcuts[].chosenIconUrl` et `startUrl` si nécessaire.

## Prérequis

- **Node.js 20+** (pour Bubblewrap)
- **JDK 17** (`JAVA_HOME` défini)
- **Android SDK** (`ANDROID_HOME` défini, avec build-tools et platform-tools)
- Un domaine servi en **HTTPS** avec `/manifest.webmanifest` et `/sw.js` accessibles (la PWA
  complète est déjà fournie par l'application Next.js : `public/manifest.webmanifest`,
  `public/sw.js`, icônes dans `public/icons/`).

## 1. Installer Bubblewrap

```bash
npm i -g @bubblewrap/cli
bubblewrap --version
```

## 2. Initialiser le projet TWA

### Option A — depuis le manifeste en ligne (recommandé en production)

```bash
bubblewrap init --manifest=https://elkhair-dz.app/manifest.webmanifest
```

Répondez aux questions avec les valeurs du tableau ci-dessus (`dz.elkhair.app`, `standalone`,
`#047857`, etc.). Bubblewrap télécharge les icônes depuis `manifest.webmanifest` et crée
`android/` (projet Gradle) + met à jour `twa-manifest.json`.

### Option B — depuis ce dépôt

```bash
mkdir -p android && cd android
bubblewrap init --manifest=../android-twa/twa-manifest.json
```

> Le champ `signingKey.path` de `twa-manifest.json` pointe vers `./android-twa/android.keystore`.
> Laissez Bubblewrap générer le keystore lors de la première compilation (il vous demande un mot
> de passe — conservez-le précieusement) ou fournissez votre propre keystore.

## 3. Compiler

```bash
bubblewrap build
```

Produits générés :

- `app-release-signed.apk` — pour tester sur un appareil (`adb install -r app-release-signed.apk`)
- `app-release-bundle.aab` — pour la publication sur Google Play

## 4. Digital Asset Links (masquer la barre du navigateur)

Pour que l'application s'affiche réellement en plein écran (sans barre d'adresse Chrome), le domaine
doit prouver qu'il appartient à l'application via `/.well-known/assetlinks.json`.

1. Récupérez l'empreinte SHA-256 de la clé de signature :

   ```bash
   keytool -list -v -keystore android.keystore -alias elkhair | grep SHA256
   # ou : bubblewrap fingerprint generate
   ```

2. Remplacez `AA:BB:CC:...` dans `public/.well-known/assetlinks.json` par votre empreinte
   (format `AA:BB:CC:DD:...` sans espaces).
3. Redéployez le site : `https://elkhair-dz.app/.well-known/assetlinks.json` doit être servi en
   `application/json` (Next.js sert automatiquement les fichiers de `public/`).
4. Vérifiez :

   ```bash
   curl https://elkhair-dz.app/.well-known/assetlinks.json
   # ou l'outil Google : https://developers.google.com/digital-asset-links/tools/generator
   ```

Si vous publiez aussi le `.aab` sur le Play Store, ajoutez l'empreinte SHA-256 de **la clé
d'upload Play** et celle de **la clé de signature Play App Signing** (Play Console → Configuration
→ Intégrité de l'application).

## 5. Tester

```bash
adb install -r app-release-signed.apk
adb shell am start -n dz.elkhair.app/.LauncherActivity
```

Vérifiez que l'application s'ouvre sans barre d'URL, que le thème émeraude est appliqué et que la
navigation (boutique, urgences 24h, Fonds Général, `/download`) fonctionne.

## 6. Publier sur Google Play

1. Créez l'application dans la **Play Console** (nom, description, icône 512×512, capture d'écran).
2. Téléversez `app-release-bundle.aab` (production, non pas APK).
3. Renseignez la fiche « Sécurité des données » : l'application utilise les paiements et les comptes
   Utilisateur (dons, authentification par e-mail/téléphone) — déclarez-le.
4. Soumettez pour révision.

## Notes de sécurité

- Ne committez **jamais** le keystore (`*.keystore`) ni son mot de passe dans un dépôt public.
- Les dons et les dossiers affichés dans l'application TWA sont exactement ceux du site : le *trust
  gate* administrateur (statut `ACTIVE` uniquement) s'applique de la même manière.
- Pour une mise à jour de la PWA, aucun rebuild Android n'est nécessaire : la TWA charge le
  contenu en ligne. Seul un changement de `manifest.webmanifest` incompatibles (icônes, couleurs,
  start_url) justifie un nouveau build.
