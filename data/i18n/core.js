// ============================================================
// data/i18n/core.js
// Dictionnaire partagé. Chaque page charge ce fichier, puis les siens :
//   accueil          → home.js, chatbot.js
//   page de projet   → <projet>.js, chatbot.js
// Chaque clé doit exister en FR et en EN.
// ============================================================

const TRANSLATIONS = { fr: {}, en: {} };

function addTranslations(textes) {
  for (const lang in textes) Object.assign(TRANSLATIONS[lang], textes[lang]);
}
