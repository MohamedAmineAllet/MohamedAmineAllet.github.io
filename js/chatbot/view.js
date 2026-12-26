// ============================================================
// js/chatbot/view.js — VUE
// Ce qu'on voit : HTML, affichage, clics. Ne prend aucune décision.
// Styles : css/chatbot.css. Textes : clés cb_* de data/i18n/.
// ============================================================

const ChatView = (() => {

  // ── Icônes ────────────────────────────────────────────────
  const ROBOT = `
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M16 4.5v3.5"/><circle cx="16" cy="3.6" r="1.6" fill="currentColor" stroke="none"/>
      <path d="M10 8h12a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5h-5.5L11 28.5V24h-1a5 5 0 0 1-5-5v-6a5 5 0 0 1 5-5Z"/>
      <g class="cb-eyes" fill="currentColor" stroke="none"><circle cx="12" cy="15" r="1.9"/><circle cx="20" cy="15" r="1.9"/></g>
      <path d="M13 19.4c1.8 1.2 4.2 1.2 6 0"/>
    </svg>`;
  const CROIX = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9m0-9l-9 9"/></svg>`;
  const FLECHE = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5"/></svg>`;

  // ── HTML ──────────────────────────────────────────────────
  const gabarit = (sujet) => `
    <div class="cb-panel" id="cb-panel" role="dialog" aria-labelledby="cb-title" hidden>
      <div class="cb-head">
        <span class="cb-avatar">${ROBOT}</span>
        <h2 id="cb-title" data-i18n="cb_title"></h2>
        <button type="button" class="cb-x cb-close" data-i18n-label="cb_close">${CROIX}</button>
      </div>
      <div class="cb-log" role="log" aria-live="polite" tabindex="0" data-i18n-label="cb_log">
        <p class="cb-msg cb-bot" data-i18n="cb_hello"></p>
        <div class="cb-sugg">
          ${[1, 2, 3].map((n) => `<button type="button" data-i18n="cb_${sujet}_q${n}"></button>`).join("")}
        </div>
      </div>
      <form class="cb-form">
        <label class="cb-sr" for="cb-input" data-i18n="cb_input"></label>
        <input id="cb-input" type="text" maxlength="500" autocomplete="off" required>
        <button type="submit" class="cb-send" data-i18n-label="cb_send">${FLECHE}</button>
      </form>
      <p class="cb-note" data-i18n="cb_note"></p>
    </div>
    <div class="cb-hint" hidden>
      <button type="button" class="cb-hint-txt" data-i18n="cb_${sujet}_hint"></button>
      <button type="button" class="cb-x cb-hint-x" data-i18n-label="cb_hint_close">${CROIX}</button>
    </div>
    <button type="button" class="cb-btn" aria-expanded="false" aria-controls="cb-panel" data-i18n-label="cb_open">
      <span class="cb-ico">${ROBOT}</span><span class="cb-txt" data-i18n="cb_btn"></span>
    </button>`;

  const texte = (cle) => TRANSLATIONS[document.documentElement.lang]?.[cle] || TRANSLATIONS.fr[cle] || "";

  // ── Création ──────────────────────────────────────────────
  function creer({ sujet, lienContact }) {
    const root = document.createElement("div");
    root.className = "cb";
    root.innerHTML = gabarit(sujet);
    document.body.append(root);
    document.body.classList.add("has-cb"); // css : dégage les contrôles 3D sous le bouton

    const $ = (s) => root.querySelector(s);
    const bouton      = $(".cb-btn");
    const fenetre     = $(".cb-panel");
    const messages    = $(".cb-log");
    const suggestions = $(".cb-sugg");
    const formulaire  = $(".cb-form");
    const champ       = $("#cb-input");
    const envoi       = $(".cb-send");
    const invitation  = $(".cb-hint");

    // ── Fenêtre ─────────────────────────────────────────────
    const estOuverte = () => !fenetre.hidden;
    const focaliser  = (el) => el.focus({ preventScroll: true });
    const basculer   = (ouverte) => {
      fenetre.hidden = !ouverte;
      root.classList.toggle("cb-open", ouverte);
      bouton.setAttribute("aria-expanded", String(ouverte));
      focaliser(ouverte ? champ : bouton);
    };

    // ── Messages ────────────────────────────────────────────
    function ajouter(contenu, classe) {
      const p = document.createElement("p");
      p.className = "cb-msg " + classe;
      p.append(...[contenu].flat()); // texte brut, jamais innerHTML : il vient de l'extérieur
      messages.append(p);
      messages.scrollTop = messages.scrollHeight;
      return p;
    }

    function ajouterErreur(cle) {
      const lien = document.createElement("a");
      lien.href = lienContact;
      lien.textContent = texte("cb_contact");
      ajouter([texte(cle) + " ", lien], "cb-bot cb-err");
    }

    let attente;
    function afficherAttente(active) {
      envoi.disabled = active;
      attente?.remove();
      attente = active ? ajouter(texte("cb_wait"), "cb-bot cb-wait") : null;
    }

    // ── Événements ──────────────────────────────────────────
    // Patron Observateur : la vue prévient, le contrôleur décide.
    function ecouter({ surOuvrir, surFermer, surQuestion, surRefusInvitation }) {
      bouton.addEventListener("click", surOuvrir);
      $(".cb-hint-txt").addEventListener("click", surOuvrir);
      $(".cb-hint-x").addEventListener("click", surRefusInvitation);
      $(".cb-close").addEventListener("click", surFermer);
      root.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && estOuverte()) surFermer();
      });
      formulaire.addEventListener("submit", (e) => {
        e.preventDefault();
        if (envoi.disabled) return; // une réponse est déjà en route
        const question = champ.value;
        champ.value = "";
        surQuestion(question);
      });
      suggestions.addEventListener("click", (e) => {
        const choix = e.target.closest("button");
        if (!choix) return;
        surQuestion(choix.textContent);
        focaliser(champ);
      });
    }

    return {
      ecouter,
      estOuverte,
      ouvrir:              () => basculer(true),
      fermer:              () => basculer(false),
      reduire:             (oui) => root.classList.toggle("cb-mini", oui),
      montrerInvitation:   (oui) => { invitation.hidden = !oui; },
      retirerSuggestions:  () => suggestions.remove(),
      ajouterQuestion:     (q) => ajouter(q, "cb-user"),
      ajouterReponse:      (r) => ajouter(r, "cb-bot"),
      ajouterErreur,
      afficherAttente,
    };
  }

  return { creer };
})();
