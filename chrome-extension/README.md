# El-Khair DZ — Extension Chrome (Manifest V3)

Extension compagnon de la plateforme **El-Khair DZ — منصة الخير** : elle affiche en direct les
patients **vérifiés et ACTIFS** (uniquement — le *trust gate* admin est respecté par l'API
`/api/extension/feed`), avec leur avancement en dinars algériens (DZD / دج).

## Fonctionnalités

| Fonction | Détail |
| --- | --- |
| **Ticker d'urgences en direct** | Liste les dossiers `ACTIVE` triés par urgence (Urgent 24h → Élevé → Normal), barre de progression, montant collecté / objectif / restant en دج. Rafraîchissement toutes les 30 s tant que le popup est ouvert. |
| **Compteur sur le badge** | Le badge de l'icône affiche le nombre de cas **URGENT_24H** vérifiés (rouge). Le service worker interroge l'API toutes les minutes via `chrome.alarms`. |
| **Alertes 90 %+** | Dès qu'un dossier franchit **90 % de financement**, une notification système est envoyée (une seule fois par dossier). Un clic sur la notification — ou sur son bouton « تبرع الآن » — ouvre directement le paiement du dossier. |
| **Paiement en 1 clic** | Bouton **« تبرع الآن · CIB / Edahabia »** : ouvre la page du patient avec le formulaire de don déjà ouvert (`/patients/<id>?donate=1#donate`) pour payer par carte CIB ou Edahabia (sandbox de démonstration ou Chargily Pay). |
| **Partage** | Boutons WhatsApp, Facebook et « نسخ النص » (copie un message bilingue prêt à coller avec le lien du dossier). |

## Installation (mode développeur)

1. Décompressez `el-khair-dz-chrome-extension.zip` (téléchargeable depuis `/download`) ou utilisez
   directement le dossier `chrome-extension/` du projet.
2. Ouvrez Chrome → `chrome://extensions`.
3. Activez le **Mode développeur** (en haut à droite).
4. Cliquez sur **Charger l'extension non empaquetée** et sélectionnez le dossier `chrome-extension/`.
5. Épinglez l'icône « El-Khair DZ » dans la barre d'outils.

## Configuration du serveur

Par défaut l'extension interroge `http://localhost:3000` (développement). Pour pointer vers une
autre instance :

1. Ouvrez le popup → bouton **⚙**.
2. Saisissez l'URL (ex. `https://elkhair-dz.app`) puis **« حفظ واختبار الاتصال »**.
3. Chrome demande l'autorisation d'accéder à ce domaine (`optional_host_permissions`) : acceptez.

L'URL est enregistrée dans `chrome.storage.local` (clé `baseUrl`).

## Architecture

```
chrome-extension/
├── manifest.json     # Manifest V3 : action, service worker, permissions (storage, alarms, notifications)
├── background.js     # Service worker : fetch /api/extension/feed, badge, alertes 90%+, clic notification
├── popup.html        # Popup RTL (ar) avec onglets : عاجل 24 ساعة · +90% · الكل
├── popup.js          # Rendu des cartes, progression DZD, partage WhatsApp/Facebook/copie, réglages
├── styles.css        # Thème émeraude / or, 384 px de large
└── icons/            # icon16.png, icon32.png, icon48.png, icon128.png (générées par npm run assets:icons)
```

## API consommée

`GET /api/extension/feed` — publique, CORS ouverte, `Cache-Control: no-store` :

```json
{
  "generatedAt": "2026-12-25T10:00:00.000Z",
  "appUrl": "http://localhost:3000",
  "stats": { "active": 8, "urgent": 3, "almostFunded": 2 },
  "items": [
    {
      "id": "…",
      "code": "EK-2026-0001",
      "patientName": "Yacine Mansouri",
      "age": 8,
      "wilayaCode": 16,
      "specialty": "PEDIATRICS",
      "urgency": "URGENT_24H",
      "goal": 1650000,
      "raisedAmount": 1012500,
      "percent": 61,
      "remaining": 637500,
      "activatedAt": "…",
      "url": "http://localhost:3000/patients/…",
      "donateUrl": "http://localhost:3000/patients/…#donate"
    }
  ]
}
```

Seuls les dossiers `ACTIVE` (validés par l'administration) sont retournés : les dossiers en attente,
rejetés ou à compléter sont invisibles pour l'extension.

## Régénérer le zip

```bash
npm run assets:icons      # génère les icônes PWA + extension (sharp)
npm run assets:extension  # reconstruit public/downloads/el-khair-dz-chrome-extension.zip
npm run assets            # les deux
```
