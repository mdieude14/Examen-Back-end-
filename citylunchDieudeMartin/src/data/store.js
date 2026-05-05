
 // store.js — Stockage in-memory pour CityLunch
 //Toutes les entités sont stockées ici sous forme de Maps.
 

// Produits 
// Contrainte métier :
//   - max 3 plats par jour
//   - max 2 desserts par jour
//   - type doit être "plat" ou "dessert"
const products = new Map();

//  Livreurs 
//  Contrainte métier :
//   - créés uniquement par le gérant
//   - notifiés par email à la création avec leur mot de passe
//   - peuvent signaler leur disponibilité
const livreurs = new Map();

//  Sacs 
//  Contrainte métier :
//   - un sac par livreur
//   - tous les mouvements (chargement / retrait / retour) sont tracés
const bags = new Map();

//  Historique des mouvements de stock 
// Chaque ajout ou retrait dans un sac est enregistré ici
const stockMovements = [];

module.exports = { products, livreurs, bags, stockMovements };
