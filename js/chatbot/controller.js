// ============================================================
// js/chatbot/controller.js — CONTRÔLEUR
// Relie le modèle et la vue : que faire, et quand.
// Charger dans l'ordre model, view, controller, AVANT I18n.init()
// pour que les textes soient traduits.
// ============================================================

(() => {
  if (!ChatModel.actif) return;

  const REDUIRE_APRES_PX = 240;
  const INVITATION = { dureeMs: 10000, attenteProjetMs: 3000, attenteAccueilMs: 2500 };

  const vue = ChatView.creer({
    sujet: ChatModel.sujet,
    lienContact: ChatModel.surProjet ? "../index.html#contact" : "#contact",
  });

  // ── Fenêtre ───────────────────────────────────────────────
  function ouvrir() {
    cacherInvitation();
    ChatModel.noterOuverture();
    vue.ouvrir();
  }

  // ── Discussion ────────────────────────────────────────────
  let occupe = false;
  async function poser(saisie) {
    const question = saisie.trim();
    if (!question || occupe) return;

    occupe = true;
    vue.retirerSuggestions();
    vue.ajouterQuestion(question);
    vue.afficherAttente(true);

    const { texte, erreur } = await ChatModel.demander(question);

    vue.afficherAttente(false);
    if (erreur) vue.ajouterErreur(erreur);
    else vue.ajouterReponse(texte);
    occupe = false;
  }

  // ── Invitation (une fois par page et par visite) ──────────
  let minuterie;
  function cacherInvitation() {
    clearTimeout(minuterie);
    vue.montrerInvitation(false);
  }

  function inviter() {
    if (vue.estOuverte() || !ChatModel.peutInviter()) return;
    ChatModel.noterInvitation();
    vue.montrerInvitation(true);
    minuterie = setTimeout(cacherInvitation, INVITATION.dureeMs);
  }

  // Page projet : peu après avoir quitté le haut de la page.
  function inviterSurProjet() {
    const surveiller = () => {
      if (scrollY < innerHeight * 0.7) return;
      removeEventListener("scroll", surveiller);
      setTimeout(inviter, INVITATION.attenteProjetMs);
    };
    addEventListener("scroll", surveiller, { passive: true });
    surveiller();
  }

  // Accueil : quand on s'arrête dans la section Projets.
  function inviterSurAccueil() {
    const projets = document.getElementById("projects");
    if (!projets) return;
    let attente;
    new IntersectionObserver(([e]) => {
      clearTimeout(attente);
      if (e.isIntersecting) attente = setTimeout(inviter, INVITATION.attenteAccueilMs);
    }, { rootMargin: "-35% 0px -35% 0px" }).observe(projets);
  }

  // ── Démarrage ─────────────────────────────────────────────
  vue.ecouter({
    surOuvrir: ouvrir,
    surFermer: vue.fermer,
    surQuestion: poser,
    surRefusInvitation: cacherInvitation,
  });

  const reduire = () => vue.reduire(scrollY > REDUIRE_APRES_PX);
  addEventListener("scroll", reduire, { passive: true });
  reduire();

  if (ChatModel.surProjet) inviterSurProjet();
  else inviterSurAccueil();
})();
