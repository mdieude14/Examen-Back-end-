/**
 * routes/products.js — PARTIE 1
 * CRUD produits (plats & desserts du jour) — routes publiques
 *
 * Contraintes métier implémentées :
 *   - Un produit a obligatoirement un type : "plat" ou "dessert"
 *   - Max 3 plats par jour (les cuisiniers préparent 3 plats)
 *   - Max 2 desserts par jour (les cuisiniers préparent 2 desserts)
 *   - La date du jour est automatiquement assignée si non fournie
 */

const express = require("express");
const { v4: uuidv4 } = require("uuid");
const { products } = require("../data/store");

const router = express.Router();

//  Helpers 

/**
 * Retourne la date du jour au format YYYY-MM-DD (fuseau Europe/Paris)
 */
function todayDate() {
  return new Date().toISOString().split("T")[0];
}

/**
 * Compte les produits d'un type donné pour une date donnée,
 * en excluant éventuellement un produit (utile lors d'un PUT).
 */
function countByTypeAndDate(type, date, excludeId = null) {
  let count = 0;
  for (const p of products.values()) {
    if (p.type === type && p.date === date && p.id !== excludeId) count++;
  }
  return count;
}

/**
 * Valide les champs d'un produit et retourne les erreurs trouvées.
 */
function validateProduct({ nom, type, prix, quantiteDisponible }, isCreate = true) {
  const errors = [];

  if (isCreate && !nom) errors.push("Le champ 'nom' est obligatoire.");
  if (nom !== undefined && typeof nom !== "string") errors.push("'nom' doit être une chaîne.");

  if (isCreate && !type) errors.push("Le champ 'type' est obligatoire.");
  if (type !== undefined && !["plat", "dessert"].includes(type)) {
    errors.push("'type' doit être 'plat' ou 'dessert'.");
  }

  if (isCreate && prix === undefined) errors.push("Le champ 'prix' est obligatoire.");
  if (prix !== undefined && (typeof prix !== "number" || prix < 0)) {
    errors.push("'prix' doit être un nombre positif.");
  }

  if (isCreate && quantiteDisponible === undefined) {
    errors.push("Le champ 'quantiteDisponible' est obligatoire.");
  }
  if (quantiteDisponible !== undefined && (!Number.isInteger(quantiteDisponible) || quantiteDisponible < 0)) {
    errors.push("'quantiteDisponible' doit être un entier positif ou nul.");
  }

  return errors;
}

//  GET /products 
/**
 * @swagger
 * /products:
 *   get:
 *     summary: Liste tous les produits (filtrable par date ou type)
 */
router.get("/", (req, res) => {
  const { date, type } = req.query;
  let list = Array.from(products.values());

  if (date) list = list.filter((p) => p.date === date);
  if (type) {
    if (!["plat", "dessert"].includes(type)) {
      return res.status(400).json({ success: false, message: "type doit être 'plat' ou 'dessert'." });
    }
    list = list.filter((p) => p.type === type);
  }

  return res.status(200).json({
    success: true,
    count: list.length,
    data: list,
  });
});

//  GET /products/:id 
router.get("/:id", (req, res) => {
  const product = products.get(req.params.id);
  if (!product) {
    return res.status(404).json({ success: false, message: "Produit introuvable." });
  }
  return res.status(200).json({ success: true, data: product });
});

//  POST /products 
/**
 * Crée un nouveau produit (plat ou dessert).
 * Règles :
 *   - max 3 plats par jour
 *   - max 2 desserts par jour
 */
router.post("/", (req, res) => {
  const { nom, type, description = "", prix, quantiteDisponible, date } = req.body;

  // Validation des champs
  const errors = validateProduct({ nom, type, prix, quantiteDisponible }, true);
  if (errors.length > 0) {
    return res.status(422).json({ success: false, message: "Données invalides.", errors });
  }

  const productDate = date || todayDate();

  //  Contrainte métier : quotas par type 
  const QUOTAS = { plat: 3, dessert: 2 };
  const currentCount = countByTypeAndDate(type, productDate);

  if (currentCount >= QUOTAS[type]) {
    return res.status(409).json({
      success: false,
      message: `Quota atteint : maximum ${QUOTAS[type]} ${type}(s) par jour. (${currentCount}/${QUOTAS[type]} pour le ${productDate})`,
    });
  }

  const newProduct = {
    id: uuidv4(),
    nom,
    type,
    description,
    prix,
    quantiteDisponible,
    date: productDate,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  products.set(newProduct.id, newProduct);

  return res.status(201).json({
    success: true,
    message: "Produit créé avec succès.",
    data: newProduct,
  });
});

//  PUT /products/:id 
/**
 * Modifie un produit existant (mise à jour partielle possible).
 */
router.put("/:id", (req, res) => {
  const product = products.get(req.params.id);
  if (!product) {
    return res.status(404).json({ success: false, message: "Produit introuvable." });
  }

  const { nom, type, description, prix, quantiteDisponible, date } = req.body;

  // Validation partielle (isCreate = false → champs optionnels)
  const errors = validateProduct({ nom, type, prix, quantiteDisponible }, false);
  if (errors.length > 0) {
    return res.status(422).json({ success: false, message: "Données invalides.", errors });
  }

  // Si le type ou la date change, revérifier les quotas
  const newType = type || product.type;
  const newDate = date || product.date;

  if (type || date) {
    const QUOTAS = { plat: 3, dessert: 2 };
    const currentCount = countByTypeAndDate(newType, newDate, product.id);
    if (currentCount >= QUOTAS[newType]) {
      return res.status(409).json({
        success: false,
        message: `Quota atteint : maximum ${QUOTAS[newType]} ${newType}(s) par jour.`,
      });
    }
  }

  const updated = {
    ...product,
    nom: nom !== undefined ? nom : product.nom,
    type: newType,
    description: description !== undefined ? description : product.description,
    prix: prix !== undefined ? prix : product.prix,
    quantiteDisponible: quantiteDisponible !== undefined ? quantiteDisponible : product.quantiteDisponible,
    date: newDate,
    updatedAt: new Date().toISOString(),
  };

  products.set(product.id, updated);

  return res.status(200).json({
    success: true,
    message: "Produit mis à jour.",
    data: updated,
  });
});

// ─── DELETE /products/:id ──────────────────────────────────────────────────────
router.delete("/:id", (req, res) => {
  if (!products.has(req.params.id)) {
    return res.status(404).json({ success: false, message: "Produit introuvable." });
  }

  products.delete(req.params.id);

  return res.status(200).json({
    success: true,
    message: "Produit supprimé avec succès.",
  });
});

module.exports = router;
