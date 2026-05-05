
 //emailService.js
 //Service d'envoi d'emails via Nodemailer.
 //En développement : utilise Ethereal (faux SMTP) → les emails sont capturés
 // et consultables via une URL de prévisualisation dans les logs.
 

const nodemailer = require("nodemailer");

let transporter = null;


 // Initialise le transporteur email.
  //En prod, remplacer par un vrai SMTP (SendGrid, Brevo, etc.)
 
async function getTransporter() {
  if (transporter) return transporter;

  // Compte Ethereal de test (généré à la volée)
  const testAccount = await nodemailer.createTestAccount();

  transporter = nodemailer.createTransport({
    host: "smtp.ethereal.email",
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });

  console.log("📧 Compte email de test Ethereal créé :", testAccount.user);
  return transporter;
}

/**
 * Envoie un email de bienvenue au livreur avec son mot de passe temporaire.
 * @param {Object} livreur  - objet livreur (nom, prenom, email)
 * @param {string} password - mot de passe en clair (avant hashage)
 */
async function sendWelcomeEmail(livreur, password) {
  try {
    const t = await getTransporter();

    const info = await t.sendMail({
      from: '"CityLunch 🍱" <no-reply@citylunch.fr>',
      to: livreur.email,
      subject: "Bienvenue chez CityLunch — Vos identifiants de connexion",
      text: `
Bonjour ${livreur.prenom} ${livreur.nom},

Votre compte livreur CityLunch a été créé par le gérant.

Vos identifiants de connexion :
  • Email    : ${livreur.email}
  • Mot de passe : ${password}

Connectez-vous sur l'application pour commencer votre service.

Bonne livraison ! 🚴
L'équipe CityLunch
      `.trim(),
      html: `
<h2>Bienvenue chez CityLunch </h2>
<p>Bonjour <strong>${livreur.prenom} ${livreur.nom}</strong>,</p>
<p>Votre compte livreur a été créé par le gérant.</p>
<table style="border-collapse:collapse;">
  <tr><td style="padding:4px 12px;"><strong>Email</strong></td><td>${livreur.email}</td></tr>
  <tr><td style="padding:4px 12px;"><strong>Mot de passe</strong></td><td><code>${password}</code></td></tr>
</table>
<p>Connectez-vous sur l'application pour commencer votre service.</p>
<p>Bonne livraison ! <br><em>L'équipe CityLunch</em></p>
      `,
    });

    // En dev Ethereal → affiche l'URL de prévisualisation
    console.log(
      `📬 Email envoyé à ${livreur.email} — Prévisualisation : ${nodemailer.getTestMessageUrl(info)}`
    );

    return { success: true, previewUrl: nodemailer.getTestMessageUrl(info) };
  } catch (err) {
    console.error("❌ Erreur envoi email :", err.message);
    return { success: false, error: err.message };
  }
}

module.exports = { sendWelcomeEmail };
