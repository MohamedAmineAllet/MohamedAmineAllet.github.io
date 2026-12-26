// ============================================================
// js/home/main.js
// Démarre les modules de l'accueil, dans l'ordre.
// ScrollFX passe en premier : les scènes 3D lisent portfolioState.
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  const modules = {
    ScrollFX,    // barre de progression + état du défilement
    Theme,       // thème sombre / clair
    I18n,        // français / anglais
    Reveal,      // apparition au défilement
    HeroScene,   // forme 3D en haut de page
    Particles,   // particules en arrière-plan
    SkillsScene, // anneaux 3D des compétences
    Cursor,      // curseur personnalisé (ordinateur seulement)
    Typewriter,  // titres qui s'écrivent tout seuls
  };

  // Si un module plante (ex. : Three.js bloqué), les autres démarrent quand même.
  for (const [nom, module] of Object.entries(modules)) {
    try {
      module.init();
    } catch (e) {
      console.error(`${nom} n'a pas démarré :`, e);
    }
  }
});
