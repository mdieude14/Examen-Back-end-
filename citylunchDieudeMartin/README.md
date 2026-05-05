# 🍱 CityLunch API

API REST sécurisée et documentée pour la plateforme de livraison de repas CityLunch.

## 📦 Composants nécessaires

| Composant | Version minimale |
|-----------|-----------------|
| [Node.js](https://nodejs.org) | >= 18.x |
| [npm](https://npmjs.com) | >= 9.x |
| Git | >= 2.x |

> ⚠️ Pas de base de données requise. Le stockage est **in-memory** (les données sont perdues au redémarrage).

---

## 🚀 Initialisation du projet

```bash
# 1. Cloner le dépôt
git clone https://github.com/VOTRE_USERNAME/citylunch-api.git
cd citylunch-api

# 2. Installer les dépendances
npm install

# 3. Démarrer le serveur en mode développement (avec rechargement automatique)
npm run dev

# OU démarrer en mode production
npm start
```

Le serveur démarre sur **http://localhost:3000**

---

## 📚 Documentation Swagger

Accessible une fois le serveur démarré :  
👉 **http://localhost:3000/api-docs**

---

## 🧪 Exécution des tests

```bash
npm test
```

Les tests couvrent la règle métier : **maximum 3 plats et 2 desserts par jour**.

---

## 📡 Routes de l'API

### 🟢 Routes publiques (Partie 1)

#### Produits (`/v1/products`)

| Méthode | Route | Description |
|---------|-------|-------------|
| `GET` | `/v1/products` | Lister tous les produits |
| `GET` | `/v1/products?date=YYYY-MM-DD` | Filtrer par date |
| `GET` | `/v1/products?type=plat\|dessert` | Filtrer par type |
| `GET` | `/v1/products/:id` | Détail d'un produit |
| `POST` | `/v1/products` | Créer un produit *(max 3 plats / 2 desserts/jour)* |
| `PUT` | `/v1/products/:id` | Modifier un produit |
| `DELETE` | `/v1/products/:id` | Supprimer un produit |

#### Livreurs (`/v1/livreurs`)

| Méthode | Route | Description |
|---------|-------|-------------|
| `GET` | `/v1/livreurs` | Lister tous les livreurs |
| `GET` | `/v1/livreurs/:id` | Détail d'un livreur |
| `POST` | `/v1/livreurs` | Créer un livreur *(email envoyé avec mot de passe)* |
| `PUT` | `/v1/livreurs/:id` | Modifier un livreur / signaler indisponibilité |
| `DELETE` | `/v1/livreurs/:id` | Supprimer un livreur |

#### Authentification

| Méthode | Route | Description |
|---------|-------|-------------|
| `POST` | `/v1/livreurs/login` | Connexion → retourne un JWT (valable 8h) |

---

### 🔒 Routes protégées JWT (Partie 2)

> Ajouter le header : `Authorization: Bearer <token>`

| Méthode | Route | Description |
|---------|-------|-------------|
| `GET` | `/v1/bags/me` | Consulter son sac |
| `POST` | `/v1/bags/me/items` | Ajouter un produit dans son sac |
| `DELETE` | `/v1/bags/me/items/:productId` | Retirer un produit du sac |
| `GET` | `/v1/bags/movements` | Historique des mouvements de stock |

---

## 🗂️ Modèle Conceptuel de Données

```
┌──────────────────────────────────────────────────────────────────────┐
│                           PRODUIT                                    │
├──────────────────────────────────────────────────────────────────────┤
│ id               UUID (PK)                                           │
│ nom              String        — ex: "Poulet rôti aux herbes"        │
│ type             Enum          — "plat" | "dessert"                  │
│ description      String        — facultatif                          │
│ prix             Float         — en euros, positif                   │
│ quantiteDisponible Integer     — stock disponible, >= 0              │
│ date             Date          — date de disponibilité (YYYY-MM-DD)  │
│ createdAt        DateTime                                            │
│ updatedAt        DateTime                                            │
│                                                                      │
│ Contraintes métier :                                                 │
│   - max 3 plats par jour                                             │
│   - max 2 desserts par jour                                          │
└──────────────────────────────────────────────────────────────────────┘
                              │ 1
                              │ est chargé dans
                              │ N
┌──────────────────────────────────────────────────────────────────────┐
│                         SAC_ITEM (entité de liaison)                 │
├──────────────────────────────────────────────────────────────────────┤
│ livreurId        UUID (FK → LIVREUR)                                 │
│ productId        UUID (FK → PRODUIT)                                 │
│ quantite         Integer  — nb d'unités dans le sac                  │
│ addedAt          DateTime                                            │
│ updatedAt        DateTime                                            │
└──────────────────────────────────────────────────────────────────────┘
                              │ N
                              │ appartient à
                              │ 1
┌──────────────────────────────────────────────────────────────────────┐
│                           SAC                                        │
├──────────────────────────────────────────────────────────────────────┤
│ livreurId        UUID (PK, FK → LIVREUR)  — 1 sac par livreur        │
│ items            SAC_ITEM[]                                          │
│ createdAt        DateTime                                            │
│ updatedAt        DateTime                                            │
└──────────────────────────────────────────────────────────────────────┘
                              │ 1
                              │ possède
                              │ 1
┌──────────────────────────────────────────────────────────────────────┐
│                         LIVREUR                                      │
├──────────────────────────────────────────────────────────────────────┤
│ id               UUID (PK)                                           │
│ nom              String                                              │
│ prenom           String                                              │
│ email            String (unique)                                     │
│ password         String (bcrypt hash)                                │
│ telephone        String        — facultatif                          │
│ disponible       Boolean       — true par défaut                     │
│ position         { lat, lng }  — transmise toutes les 10 min         │
│ createdAt        DateTime                                            │
│ updatedAt        DateTime                                            │
│                                                                      │
│ Contraintes métier :                                                 │
│   - créé uniquement par le gérant                                    │
│   - notifié par email à la création (mot de passe généré)            │
│   - peut signaler son indisponibilité                                │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│                       STOCK_MOVEMENT (traçabilité)                   │
├──────────────────────────────────────────────────────────────────────┤
│ id               String                                              │
│ type             Enum  — "CHARGEMENT" | "RETOUR"                     │
│ livreurId        UUID (FK → LIVREUR)                                 │
│ livreurNom       String                                              │
│ productId        UUID (FK → PRODUIT)                                 │
│ productNom       String                                              │
│ quantite         Integer                                             │
│ timestamp        DateTime                                            │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 🏗️ Structure du projet

```
citylunch-api/
├── src/
│   ├── app.js                   # Point d'entrée Express
│   ├── data/
│   │   └── store.js             # Stockage in-memory
│   ├── middleware/
│   │   └── auth.js              # Middleware JWT
│   ├── routes/
│   │   ├── products.js          # Routes produits (Partie 1)
│   │   ├── livreurs.js          # Routes livreurs (Parties 1 & 2)
│   │   └── bags.js              # Routes sac, protégées JWT (Partie 2)
│   └── services/
│       └── emailService.js      # Notification email (Nodemailer/Ethereal)
├── tests/
│   └── products.test.js         # Tests unitaires (Partie 3)
├── docs/
│   └── swagger.json             # Documentation OpenAPI 3.0
├── package.json
└── README.md
```

---

## 🔗 Dépôt Git

```
https://github.com/VOTRE_USERNAME/citylunch-api
```

> **Note** : Remplacer `VOTRE_USERNAME` par votre identifiant GitHub.

---

## 📧 Emails en développement

Le service email utilise [Ethereal](https://ethereal.email/) en mode développement.  
Les emails ne sont pas réellement envoyés mais sont capturés et consultables via une **URL de prévisualisation** affichée dans les logs du serveur et retournée dans la réponse API (`_dev_emailPreview`).

---

## 🔐 Variables d'environnement

| Variable | Défaut | Description |
|----------|--------|-------------|
| `PORT` | `3000` | Port d'écoute |
| `JWT_SECRET` | `citylunch_secret_dev_2024` | Clé secrète JWT (à changer en prod !) |
#   E x a m e n - B a c k - e n d -  
 