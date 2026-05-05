/**
 * app.js — Point d'entrée de l'API CityLunch
 *
 * Stack : Express + JWT + Nodemailer + Swagger UI
 * Documentation Swagger disponible sur : GET /api-docs
 */

const express = require("express");
const swaggerUi = require("swagger-ui-express");
const swaggerDocument = require("../docs/swagger.json");

const productsRouter = require("./routes/products");
const livreursRouter = require("./routes/livreurs");
const bagsRouter = require("./routes/bags");

const app = express();

// ─── Middlewares globaux ───────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Logging basique des requêtes
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ─── Documentation Swagger ─────────────────────────────────────────────────────
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));

// ─── Routes API v1 ─────────────────────────────────────────────────────────────
app.use("/v1/products", productsRouter);
app.use("/v1/livreurs", livreursRouter);
app.use("/v1/bags", bagsRouter);

// ─── Route racine ──────────────────────────────────────────────────────────────
app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "🍱 Bienvenue sur l'API CityLunch",
    version: "1.0.0",
    documentation: "/api-docs",
    endpoints: {
      products: "/v1/products",
      livreurs: "/v1/livreurs",
      bags: "/v1/bags/me (JWT requis)",
    },
  });
});

// ─── 404 handler ───────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ success: false, message: "Route introuvable." });
});

// ─── Error handler global ──────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(" Erreur non gérée :", err);
  res.status(500).json({ success: false, message: "Erreur interne du serveur." });
});

// ─── Démarrage du serveur ──────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;

// N'écoute que si ce fichier est exécuté directement (pas lors des tests Jest)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 Serveur CityLunch démarré sur http://localhost:${PORT}`);
    console.log(`📚 Documentation Swagger : http://localhost:${PORT}/api-docs`);
  });
}

module.exports = app; // export pour les tests
