/*
  routes/bags.js — PARTIE 2 (routes protégées JWT)
 
  Routes accessibles uniquement aux livreurs authentifiés :
    GET    /bags/me           → consulter son sac
    POST   /bags/me/items     → ajouter un produit dans son sac
    DELETE /bags/me/items/:productId → retirer un produit de son sac
 
  Contraintes métier :
   - Un livreur ne peut gérer QUE son propre sac
    - La quantité ajoutée ne peut pas dépasser le stock disponible du produit
    - Chaque mouvement (ajout / retrait) est enregistré dans stockMovements
    - La quantite du produit dans le store est décrémentée lors du chargement
      et réincrémentée lors du retrait (retour)
 */

const express = require("express");
const { bags, products, stockMovements } = require("../data/store");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// Toutes les routes de ce fichier requièrent un JWT valide
router.use(requireAuth);

// ─── GET /bags/me ──────────────────────────────────────────────────────────────
/**
 * Consulter le contenu de son sac.
 * Retourne les items avec les détails de chaque produit.
 */
router.get("/me", (req, res) => {
  const bag = bags.get(req.livreur.id);

  if (!bag) {
    return res.status(404).json({ success: false, message: "Sac introuvable." });
  }

  // Enrichir les items avec les infos produit actuelles
  const enrichedItems = bag.items.map((item) => {
    const product = products.get(item.productId);
    return {
      ...item,
      product: product || { id: item.productId, nom: "[Produit supprimé]" },
    };
  });

  return res.status(200).json({
    success: true,
    data: {
      livreurId: req.livreur.id,
      livreur: `${req.livreur.prenom} ${req.livreur.nom}`,
      items: enrichedItems,
      totalItems: enrichedItems.reduce((sum, i) => sum + i.quantite, 0),
      updatedAt: bag.updatedAt,
    },
  });
});

// ─── POST /bags/me/items ───────────────────────────────────────────────────────
/**
 * Ajouter un produit dans son sac (chargement en début / cours de service).
 *
 * Body attendu : { productId: string, quantite: number }
 *
 * Règles :
 *   - Le produit doit exister
 *   - quantite doit être un entier > 0
 *   - quantite ne peut pas dépasser le stock disponible du produit
 *   - Le stock du produit est décrémenté
 *   - Le mouvement est tracé dans stockMovements
 */
router.post("/me/items", (req, res) => {
  const { productId, quantite } = req.body;

  // Validation
  if (!productId) {
    return res.status(400).json({ success: false, message: "'productId' est requis." });
  }
  if (!Number.isInteger(quantite) || quantite <= 0) {
    return res.status(422).json({
      success: false,
      message: "'quantite' doit être un entier  positif.",
    });
  }

  // Vérification du produit
  const product = products.get(productId);
  if (!product) {
    return res.status(404).json({ success: false, message: "Produit introuvable." });
  }

  //  Contrainte métier : stock suffisant 
  if (product.quantiteDisponible < quantite) {
    return res.status(409).json({
      success: false,
      message: `Stock insuffisant. Disponible : ${product.quantiteDisponible}, demandé : ${quantite}.`,
      stockDisponible: product.quantiteDisponible,
    });
  }

  const bag = bags.get(req.livreur.id);
  if (!bag) {
    return res.status(404).json({ success: false, message: "Sac du livreur introuvable." });
  }

  // Si le produit est déjà dans le sac → incrémenter la quantité
  const existingItem = bag.items.find((i) => i.productId === productId);

  if (existingItem) {
    existingItem.quantite += quantite;
    existingItem.updatedAt = new Date().toISOString();
  } else {
    bag.items.push({
      productId,
      quantite,
      addedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  bag.updatedAt = new Date().toISOString();

  // Décrémenter le stock du produit
  products.set(productId, {
    ...product,
    quantiteDisponible: product.quantiteDisponible - quantite,
    updatedAt: new Date().toISOString(),
  });

  //  Traçabilité : enregistrement du mouvement de stock 
  stockMovements.push({
    id: `mv_${Date.now()}`,
    type: "CHARGEMENT",
    livreurId: req.livreur.id,
    livreurNom: `${req.livreur.prenom} ${req.livreur.nom}`,
    productId,
    productNom: product.nom,
    quantite,
    timestamp: new Date().toISOString(),
  });

  return res.status(200).json({
    success: true,
    message: `${quantite} x "${product.nom}" ajouté(s) au sac.`,
    data: bag,
  });
});

//  DELETE /bags/me/items/:productId 
/**
 * Retirer un produit du sac (retour partiel ou total en fin de service).
 *
 * Query param : ?quantite=N (défaut = tout retirer)
 *
 * Règles :
 *   - Le produit doit être dans le sac
 *   - La quantité retirée est réintégrée au stock du produit
 *   - Le mouvement est tracé
 */
router.delete("/me/items/:productId", (req, res) => {
  const { productId } = req.params;
  const quantiteToRemove = req.query.quantite ? parseInt(req.query.quantite, 10) : null;

  if (quantiteToRemove !== null && (!Number.isInteger(quantiteToRemove) || quantiteToRemove <= 0)) {
    return res.status(422).json({
      success: false,
      message: "'quantite' doit être un entier strictement positif.",
    });
  }

  const bag = bags.get(req.livreur.id);
  if (!bag) {
    return res.status(404).json({ success: false, message: "Sac introuvable." });
  }

  const itemIndex = bag.items.findIndex((i) => i.productId === productId);
  if (itemIndex === -1) {
    return res.status(404).json({
      success: false,
      message: "Ce produit n'est pas dans votre sac.",
    });
  }

  const item = bag.items[itemIndex];
  const quantiteRet = quantiteToRemove !== null
    ? Math.min(quantiteToRemove, item.quantite)
    : item.quantite;

  // Réintégrer au stock
  const product = products.get(productId);
  if (product) {
    products.set(productId, {
      ...product,
      quantiteDisponible: product.quantiteDisponible + quantiteRet,
      updatedAt: new Date().toISOString(),
    });
  }

  // Mise à jour du sac
  if (quantiteRet >= item.quantite) {
    bag.items.splice(itemIndex, 1); // retrait total
  } else {
    bag.items[itemIndex].quantite -= quantiteRet;
    bag.items[itemIndex].updatedAt = new Date().toISOString();
  }
  bag.updatedAt = new Date().toISOString();

  // ── Traçabilité ──────────────────────────────────────────────────────────
  stockMovements.push({
    id: `mv_${Date.now()}`,
    type: "RETOUR",
    livreurId: req.livreur.id,
    livreurNom: `${req.livreur.prenom} ${req.livreur.nom}`,
    productId,
    productNom: product?.nom || productId,
    quantite: quantiteRet,
    timestamp: new Date().toISOString(),
  });

  return res.status(200).json({
    success: true,
    message: `${quantiteRet} x "${product?.nom || productId}" retiré(s) du sac.`,
    data: bag,
  });
});

// ─── GET /bags/movements ───────────────────────────────────────────────────────
/**
 * Historique des mouvements de stock du livreur connecté.
 */
router.get("/movements", (req, res) => {
  const movements = stockMovements.filter((m) => m.livreurId === req.livreur.id);
  return res.status(200).json({
    success: true,
    count: movements.length,
    data: movements,
  });
});

module.exports = router;
