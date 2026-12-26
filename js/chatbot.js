// ============================================================
// js/chatbot.js
// Bouton flottant + fenêtre de discussion avec l'assistant IA.
// Dépend de : data/translations.js, js/i18n.js, css/chatbot.css
// À charger AVANT I18n.init(), pour que les textes soient traduits.
// ============================================================

(() => {
  // ── Adresse du serveur ────────────────────────────────────
  // En ligne : colle ici l'adresse du Worker Cloudflare.
  // Tant qu'elle est vide, le bouton reste caché sur le vrai site.
  const API_EN_LIGNE = "";
  const enLocal = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
  const API = enLocal ? "http://localhost:8787" : API_EN_LIGNE;
  if (!API) return;

  // ── Page actuelle : change l'invitation et les suggestions ──
  const page = (location.pathname.match(/projects\/(\w+)/) || [])[1] || "home";
  const surProjet = ["drone", "budgets", "minimoodle"].includes(page);
  const sujet = surProjet ? page : "home";
  const t = (cle) => TRANSLATIONS[document.documentElement.lang]?.[cle] || TRANSLATIONS.fr[cle] || "";

  // ── HTML ──────────────────────────────────────────────────
  const ROBOT = `
    <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M16 4.5v3.5"/><circle cx="16" cy="3.6" r="1.6" fill="currentColor" stroke="none"/>
      <path d="M10 8h12a5 5 0 0 1 5 5v6a5 5 0 0 1-5 5h-5.5L11 28.5V24h-1a5 5 0 0 1-5-5v-6a5 5 0 0 1 5-5Z"/>
      <g class="cb-eyes" fill="currentColor" stroke="none"><circle cx="12" cy="15" r="1.9"/><circle cx="20" cy="15" r="1.9"/></g>
      <path d="M13 19.4c1.8 1.2 4.2 1.2 6 0"/>
    </svg>`;
  const CROIX = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3.5 3.5l9 9m0-9l-9 9"/></svg>`;

  const root = document.createElement("div");
  root.className = "cb";
  root.innerHTML = `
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
        <button type="submit" class="cb-send" data-i18n-label="cb_send">
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 16V4M4.5 9.5 10 4l5.5 5.5"/></svg>
        </button>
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
  document.body.append(root);
  document.body.classList.add("has-cb"); // css : dégage les contrôles 3D sous le bouton

  const $ = (s) => root.querySelector(s);
  const panel = $(".cb-panel"), log = $(".cb-log"), input = $("#cb-input"), btn = $(".cb-btn"), hint = $(".cb-hint");

  // ── Ouvrir / fermer ───────────────────────────────────────
  function ouvrir() {
    cacherInvitation();
    sessionStorage.setItem("cb-vu", "1");
    panel.hidden = false;
    root.classList.add("cb-open");
    btn.setAttribute("aria-expanded", "true");
    input.focus({ preventScroll: true });
  }
  function fermer() {
    panel.hidden = true;
    root.classList.remove("cb-open");
    btn.setAttribute("aria-expanded", "false");
    btn.focus({ preventScroll: true });
  }
  btn.addEventListener("click", ouvrir);
  $(".cb-close").addEventListener("click", fermer);
  root.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) fermer(); });

  // Le texte du bouton se replie dès qu'on descend dans la page
  const replier = () => root.classList.toggle("cb-mini", scrollY > 240);
  addEventListener("scroll", replier, { passive: true });
  replier();

  // ── Invitation (une fois par page et par visite) ──────────
  let minuterie;
  function cacherInvitation() {
    clearTimeout(minuterie);
    hint.hidden = true;
  }
  function inviter() {
    const cle = "cb-invite-" + sujet;
    if (!panel.hidden || sessionStorage.getItem("cb-vu") || sessionStorage.getItem(cle)) return;
    sessionStorage.setItem(cle, "1");
    hint.hidden = false;
    minuterie = setTimeout(cacherInvitation, 10000);
  }
  $(".cb-hint-txt").addEventListener("click", ouvrir);
  $(".cb-hint-x").addEventListener("click", cacherInvitation);

  // Page projet : 3 s après avoir quitté le haut de la page.
  // Accueil : après 2,5 s dans la section Projets.
  if (surProjet) {
    const surveiller = () => {
      if (scrollY < innerHeight * 0.7) return;
      removeEventListener("scroll", surveiller);
      setTimeout(inviter, 3000);
    };
    addEventListener("scroll", surveiller, { passive: true });
    surveiller();
  } else {
    const projets = document.getElementById("projects");
    let attente;
    if (projets) new IntersectionObserver(([e]) => {
      clearTimeout(attente);
      if (e.isIntersecting) attente = setTimeout(inviter, 2500);
    }, { rootMargin: "-35% 0px -35% 0px" }).observe(projets);
  }

  // ── Discussion ────────────────────────────────────────────
  function ajouter(texte, classe) {
    const p = document.createElement("p");
    p.className = "cb-msg " + classe;
    p.textContent = texte; // jamais innerHTML : le texte vient de l'extérieur
    log.append(p);
    log.scrollTop = log.scrollHeight;
    return p;
  }

  function ajouterErreur(cle) {
    const p = ajouter(t(cle) + " ", "cb-bot cb-err");
    const a = document.createElement("a");
    a.href = surProjet ? "../index.html#contact" : "#contact";
    a.textContent = t("cb_contact");
    p.append(a);
    log.scrollTop = log.scrollHeight;
  }

  let occupe = false;
  async function envoyer(question) {
    question = question.trim();
    if (!question || occupe) return;
    occupe = true;
    $(".cb-send").disabled = true;
    $(".cb-sugg")?.remove();
    ajouter(question, "cb-user");
    const attente = ajouter(t("cb_wait"), "cb-bot cb-wait");
    try {
      const r = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal: AbortSignal.timeout(40000),
      });
      const data = await r.json().catch(() => ({}));
      attente.remove();
      if (r.ok && data.reponse) ajouter(data.reponse.replace(/\*\*/g, ""), "cb-bot");
      else ajouterErreur(r.status === 429 ? "cb_err_limit" : "cb_err");
    } catch {
      attente.remove();
      ajouterErreur("cb_err");
    }
    occupe = false;
    $(".cb-send").disabled = false;
  }

  $(".cb-form").addEventListener("submit", (e) => {
    e.preventDefault();
    if (occupe) return;
    envoyer(input.value);
    input.value = "";
  });
  $(".cb-sugg").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (b) { envoyer(b.textContent); input.focus({ preventScroll: true }); }
  });
})();
