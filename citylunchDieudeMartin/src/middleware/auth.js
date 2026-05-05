
 // auth.js — Middleware d'authentification JWT
 // Vérifie que le token Bearer est valide et injecte le livreur dans req.livreur
 

const jwt = require("jsonwebtoken");
const { livreurs } = require("../data/store");

const JWT_SECRET = process.env.JWT_SECRET || "citylunch_secret_dev_2024";

/**
 * Génère un JWT pour un livreur donné.
 * @param {Object} livreur
 * @returns {string} token JWT
 */
function generateToken(livreur) {
  return jwt.sign(
    { id: livreur.id, email: livreur.email, role: "livreur" },
    JWT_SECRET,
    { expiresIn: "8h" } // durée d'un service
  );
}

/**
 * Middleware Express — protège les routes par JWT.
 * Usage : router.get("/route", requireAuth, handler)
 */
function requireAuth(req, res, next) {
  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      success: false,
      message: "Token d'authentification manquant. Format attendu : Bearer <token>",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    // Vérifie que le livreur existe toujours en mémoire
    const livreur = livreurs.get(decoded.id);
    if (!livreur) {
      return res.status(401).json({
        success: false,
        message: "Livreur introuvable ou compte supprimé.",
      });
    }

    req.livreur = livreur; // disponible dans tous les handlers suivants
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Token expiré." });
    }
    return res.status(401).json({ success: false, message: "Token invalide." });
  }
}

module.exports = { generateToken, requireAuth, JWT_SECRET };
