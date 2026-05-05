/**
 * tests/products.test.js — PARTIE 3
 *
 * Test unitaire de la règle métier :
 *   "Les cuisiniers préparent 3 plats et 2 desserts par jour maximum.
 *    L'API doit refuser la création d'un 4e plat ou d'un 3e dessert."
 *
 * Commande : npm test
 */

const request = require("supertest");
const app = require("../src/app");

//  Données de test 
const TODAY = new Date().toISOString().split("T")[0];

const makePlat = (n) => ({
  nom: `Plat test ${n}`,
  type: "plat",
  prix: 8.5,
  quantiteDisponible: 10,
  date: TODAY,
});

const makeDessert = (n) => ({
  nom: `Dessert test ${n}`,
  type: "dessert",
  prix: 3.0,
  quantiteDisponible: 10,
  date: TODAY,
});

//  Tests 

describe("RÈGLE MÉTIER — Quota journalier des produits", () => {
  //  Plats 

  describe("Plats : maximum 3 par jour", () => {
    test(" Création du 1er plat → 201", async () => {
      const res = await request(app).post("/v1/products").send(makePlat(1));
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.type).toBe("plat");
    });

    test(" Création du 2e plat → 201", async () => {
      const res = await request(app).post("/v1/products").send(makePlat(2));
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    test(" Création du 3e plat → 201", async () => {
      const res = await request(app).post("/v1/products").send(makePlat(3));
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    test(" Création du 4e plat → 409 Quota atteint", async () => {
      const res = await request(app).post("/v1/products").send(makePlat(4));
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/quota atteint/i);
    });
  });

  //  Desserts 

  describe("Desserts : maximum 2 par jour", () => {
    test(" Création du 1er dessert → 201", async () => {
      const res = await request(app).post("/v1/products").send(makeDessert(1));
      expect(res.status).toBe(201);
      expect(res.body.data.type).toBe("dessert");
    });

    test(" Création du 2e dessert → 201", async () => {
      const res = await request(app).post("/v1/products").send(makeDessert(2));
      expect(res.status).toBe(201);
    });

    test(" Création du 3e dessert → 409 Quota atteint", async () => {
      const res = await request(app).post("/v1/products").send(makeDessert(3));
      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toMatch(/quota atteint/i);
    });
  });

  //  Validation des champs 

  describe("Validation des champs produit", () => {
    test(" Création sans 'nom' → 422", async () => {
      const res = await request(app)
        .post("/v1/products")
        .send({ type: "plat", prix: 8.5, quantiteDisponible: 10, date: "2099-01-01" });
      expect(res.status).toBe(422);
    });

    test(" Type invalide 'boisson' → 422", async () => {
      const res = await request(app).post("/v1/products").send({
        nom: "Coca",
        type: "boisson",
        prix: 2.0,
        quantiteDisponible: 5,
        date: "2099-01-01",
      });
      expect(res.status).toBe(422);
      expect(res.body.errors).toEqual(
        expect.arrayContaining([expect.stringMatching(/type/i)])
      );
    });

    test(" Prix négatif → 422", async () => {
      const res = await request(app).post("/v1/products").send({
        nom: "Plat gratuit",
        type: "plat",
        prix: -5,
        quantiteDisponible: 10,
        date: "2099-01-01",
      });
      expect(res.status).toBe(422);
    });
  });

  //  CRUD basique 

  describe("CRUD produits", () => {
    let createdId;

    test("✅ GET /products → liste vide au départ possible ou avec des produits", async () => {
      const res = await request(app).get("/v1/products").query({ date: "2099-12-31" });
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);
    });

    test("✅ Création d'un produit avec date future → 201", async () => {
      const res = await request(app).post("/v1/products").send({
        nom: "Tarte aux pommes",
        type: "dessert",
        prix: 3.5,
        quantiteDisponible: 15,
        date: "2099-12-31",
      });
      expect(res.status).toBe(201);
      createdId = res.body.data.id;
      expect(createdId).toBeDefined();
    });

    test("✅ GET /products/:id → produit trouvé", async () => {
      const res = await request(app).get(`/v1/products/${createdId}`);
      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe(createdId);
    });

    test("✅ PUT /products/:id → mise à jour du prix", async () => {
      const res = await request(app)
        .put(`/v1/products/${createdId}`)
        .send({ prix: 4.0 });
      expect(res.status).toBe(200);
      expect(res.body.data.prix).toBe(4.0);
    });

    test("✅ DELETE /products/:id → suppression", async () => {
      const res = await request(app).delete(`/v1/products/${createdId}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    test("❌ GET /products/:id après suppression → 404", async () => {
      const res = await request(app).get(`/v1/products/${createdId}`);
      expect(res.status).toBe(404);
    });
  });
});
