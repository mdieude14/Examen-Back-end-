/**
 * routes/livreurs.js — PARTIES 1 & 2
 *
 * Routes publiques (Partie 1) :
 *   POST   /livreurs         → créer un livreur (+ envoi email avec mot de passe)
 *   GET    /livreurs         → liste tous les livreurs
 *   GET    /livreurs/:id     → détail d'un livreur
 *   PUT    /livreurs/:id     → modifier un livreur
 *   DELETE /livreurs/:id     → supprimer un livreur
 *
 * Route d'authentification (Partie 2) :
 *   POST   /livreurs/login   → connexion → JWT
 *
 * Contraintes métier :
 *   - Le gérant crée les comptes livreurs
 *   - Le livreur reçoit un email avec son mot de passe à la création
 *   - Le mot de passe est haché en base (bcrypt)
 *   - Le livreur peut signaler sa disponibilité
 */

const express = require("express");
const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");
const { livreurs, bags, stockMovements } = require("../data/store");
const { generateToken } = require("../middleware/auth");
const { sendWelcomeEmail } = require("../services/emailService");

const router = express.Router();
const SALT_ROUNDS = 10;

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Génère un mot de passe aléatoire de longueur donnée */
function generatePassword(length = 10) {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$";
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

/** Supprime le hash du mot de passe avant de renvoyer un livreur au client */
function sanitizeLivreur(livreur) {
  const { password, ...safe } = livreur;
  return safe;
}

/** Validation basique des champs livreur */
function validateLivreur({ nom, prenom, email, telephone }, isCreate = true) {
  const errors = [];
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (isCreate && !nom) errors.push("'nom' est obligatoire.");
  if (isCreate && !prenom) errors.push("'prenom' est obligatoire.");

  if (isCreate && !email) errors.push("'email' est obligatoire.");
  if (email && !emailRegex.test(email)) errors.push("'email' n'est pas valide.");

  if (telephone !== undefined && typeof telephone !== "string") {
    errors.push("'telephone' doit être une chaîne.");
  }

  return errors;
}

// ─── GET /livreurs ─────────────────────────────────────────────────────────────
router.get("/", (req, res) => {
  const list = Array.from(livreurs.values()).map(sanitizeLivreur);
  return res.status(200).json({ success: true, count: list.length, data: list });
});

// ─── GET /livreurs/:id ─────────────────────────────────────────────────────────
router.get("/:id", (req, res) => {
  const livreur = livreurs.get(req.params.id);
  if (!livreur) {
    return res.status(404).json({ success: false, message: "Livreur introuvable." });
  }
  return res.status(200).json({ success: true, data: sanitizeLivreur(livreur) });
});

// ─── POST /livreurs ─────────────────────────────────────────────────────────────
/**
 * Création d'un livreur par le gérant.
 * → Le mot de passe est généré automatiquement et envoyé par email.
 */
router.post("/", async (req, res) => {
  const { nom, prenom, email, telephone = "" } = req.body;

  const errors = validateLivreur({ nom, prenom, email, telephone }, true);
  if (errors.length > 0) {
    return res.status(422).json({ success: false, message: "Données invalides.", errors });
  }

  // Unicité de l'email
  const emailExists = Array.from(livreurs.values()).some(
    (l) => l.email.toLowerCase() === email.toLowerCase()
  );
  if (emailExists) {
    return res.status(409).json({ success: false, message: "Un livreur avec cet email existe déjà." });
  }

  // Génération et hashage du mot de passe
  const plainPassword = generatePassword(10);
  const hashedPassword = await bcrypt.hash(plainPassword, SALT_ROUNDS);

  const newLivreur = {
    id: uuidv4(),
    nom,
    prenom,
    email: email.toLowerCase(),
    telephone,
    password: hashedPassword,
    disponible: true,         // Disponible par défaut à la création
    position: null,           // Transmise toutes les 10 min en production
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  livreurs.set(newLivreur.id, newLivreur);

  // Création du sac vide associé au livreur
  bags.set(newLivreur.id, {
    livreurId: newLivreur.id,
    items: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  // ── Notification email (Partie 2) ─────────────────────────────────────────
  const emailResult = await sendWelcomeEmail(newLivreur, plainPassword);

  return res.status(201).json({
    success: true,
    message: "Livreur créé. Un email avec les identifiants de connexion a été envoyé.",
    data: sanitizeLivreur(newLivreur),
    // En dev uniquement → URL de prévisualisation de l'email Ethereal
    _dev_emailPreview: emailResult.previewUrl || null,
  });
});

// ─── PUT /livreurs/:id ─────────────────────────────────────────────────────────
router.put("/:id", async (req, res) => {
  const livreur = livreurs.get(req.params.id);
  if (!livreur) {
    return res.status(404).json({ success: false, message: "Livreur introuvable." });
  }

  const { nom, prenom, email, telephone, disponible } = req.body;

  const errors = validateLivreur({ nom, prenom, email, telephone }, false);
  if (errors.length > 0) {
    return res.status(422).json({ success: false, message: "Données invalides.", errors });
  }

  // Vérifier l'unicité de l'email si changement
  if (email && email.toLowerCase() !== livreur.email) {
    const emailExists = Array.from(livreurs.values()).some(
      (l) => l.email.toLowerCase() === email.toLowerCase() && l.id !== livreur.id
    );
    if (emailExists) {
      return res.status(409).json({ success: false, message: "Cet email est déjà utilisé." });
    }
  }

  const updated = {
    ...livreur,
    nom: nom !== undefined ? nom : livreur.nom,
    prenom: prenom !== undefined ? prenom : livreur.prenom,
    email: email !== undefined ? email.toLowerCase() : livreur.email,
    telephone: telephone !== undefined ? telephone : livreur.telephone,
    // disponible peut être mis à jour via ce champ (signaler indisponibilité)
    disponible: disponible !== undefined ? Boolean(disponible) : livreur.disponible,
    updatedAt: new Date().toISOString(),
  };

  livreurs.set(livreur.id, updated);

  return res.status(200).json({
    success: true,
    message: "Livreur mis à jour.",
    data: sanitizeLivreur(updated),
  });
});

//  DELETE /livreurs/:id 
router.delete("/:id", (req, res) => {
  if (!livreurs.has(req.params.id)) {
    return res.status(404).json({ success: false, message: "Livreur introuvable." });
  }

  livreurs.delete(req.params.id);
  bags.delete(req.params.id); // supprime aussi le sac associé

  return res.status(200).json({ success: true, message: "Livreur supprimé." });
});

//  POST /livreurs/login 
/**
 * Connexion du livreur → retourne un JWT valable 8h (durée d'un service).
 *
 * ⚠️ Cette route DOIT être déclarée AVANT /:id pour ne pas être capturée
 *    par le paramètre dynamique.
 */
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ success: false, message: "Email et mot de passe requis." });
  }

  // Recherche du livreur par email
  const livreur = Array.from(livreurs.values()).find(
    (l) => l.email === email.toLowerCase()
  );

  if (!livreur) {
    // Message d'erreur pour ne pas révéler si l'email existe
    return res.status(401).json({ success: false, message: "Identifiants incorrects." });
  }

  // Vérification du mot de passe
  const verifPassword = await bcrypt.compare(password, livreur.password);
  if (!verifPassword) {
    return res.status(401).json({ success: false, message: "Identifiants incorrects." });
  }

  const token = generateToken(livreur);

  return res.status(200).json({
    success: true,
    message: "Connexion réussie.",
    token,
    livreur: sanitizeLivreur(livreur),
  });
});

module.exports = router;
