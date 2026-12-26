// ============================================================
// js/projects/minimoodle-phone.js
// Téléphone 3D (CSS) de la page Mini Moodle : le visiteur navigue
// dans les maquettes Figma en touchant leurs vrais boutons.
// Une visite automatique tourne jusqu'à la première interaction.
// Dépend de : data/i18n/, js/i18n.js (déjà initialisé)
// ============================================================

(() => {
  const phone = document.getElementById("phone");
  if (!phone) return;

  const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PATH = "../data/projects/images/MiniMoodle/";
  const TOUR = ["dashboard", "cours", "cours-details", "travaux", "travail-a-faire", "quiz", "quiz-question", "quiz-fini"];
  const TOUR_MS = 3400;

  // Zones touchables : [x, y, largeur, hauteur, écran visé]
  // dans un repère de 200 de large (l'écran fait 200 × 434,8)
  const NAV = [["dashboard", 44], ["cours", 72], ["travaux", 100], ["quiz", 128], ["profil", 156]]
    .map(([to, x]) => [x - 13, 397, 26, 26, to]);
  const BACK = (to) => [10, 41, 28, 28, to];
  const LOGIN = [108, 341, 40, 16, "connexion"];
  const FILTERS_T = [[12, 107, 50, 17, "travaux"], [64, 107, 24, 17, "travaux-a-faire"], [124, 107, 25, 17, "travaux-remis"], [151, 107, 33, 17, "travaux-corriges"]];
  const FILTERS_Q = [[12, 107, 41, 17, "quiz"], [56, 107, 50, 17, "quiz-non-commence"], [109, 107, 31, 17, "quiz-termines"]];
  const ROW = (y, to) => [12, y, 176, 31, to];

  // tab : bouton de section allumé à côté du téléphone
  const SCREENS = {
    "connexion":         { tab: "connexion", spots: [[122, 271, 58, 18, "dashboard"], [122, 308, 32, 15, "inscription-1"]] },
    "inscription-1":     { tab: "connexion", spots: [[121, 305, 59, 18, "inscription-2"], LOGIN] },
    "inscription-2":     { tab: "connexion", spots: [[122, 270, 58, 18, "inscription-3"], [17, 271, 28, 15, "inscription-1"], LOGIN] },
    "inscription-3":     { tab: "connexion", spots: [[121, 290, 59, 18, "dashboard"], [17, 291, 28, 15, "inscription-2"], LOGIN] },
    "dashboard":         { tab: "dashboard", spots: [[12, 112, 176, 26, "quiz-details"], [12, 140, 176, 25, "travail-corrige"], [12, 309, 98, 79, "cours-details"], [131, 289, 58, 15, "cours"], ...NAV] },
    "cours":             { tab: "cours", spots: [[12, 313, 176, 81, "cours-details"], [102, 107, 50, 17, "cours-termines"], ...NAV] },
    "cours-termines":    { tab: "cours", spots: [[12, 107, 44, 17, "cours"], ...NAV] },
    "cours-details":     { tab: "cours", spots: [BACK("cours"), ...NAV] },
    "travaux":           { tab: "travaux", spots: [ROW(138, "travail-corrige"), ROW(174, "travail-a-faire"), ...FILTERS_T, ...NAV] },
    "travaux-a-faire":   { tab: "travaux", spots: [ROW(154, "travail-a-faire"), ...FILTERS_T, ...NAV] },
    "travaux-remis":     { tab: "travaux", spots: [...FILTERS_T, ...NAV] },
    "travaux-corriges":  { tab: "travaux", spots: [ROW(154, "travail-corrige"), ...FILTERS_T, ...NAV] },
    "travail-corrige":   { tab: "travaux", spots: [BACK("travaux"), ...NAV] },
    "travail-a-faire":   { tab: "travaux", spots: [[12, 341, 176, 19, "travaux-remis"], BACK("travaux"), ...NAV] },
    "quiz":              { tab: "quiz", spots: [ROW(138, "quiz-details"), ROW(174, "quiz-fini"), ...FILTERS_Q, ...NAV] },
    "quiz-non-commence": { tab: "quiz", spots: [ROW(154, "quiz-details"), ...FILTERS_Q, ...NAV] },
    "quiz-termines":     { tab: "quiz", spots: [ROW(154, "quiz-fini"), ...FILTERS_Q, ...NAV] },
    "quiz-details":      { tab: "quiz", spots: [[12, 194, 176, 18, "quiz-question"], BACK("quiz"), ...NAV] },
    "quiz-question":     { tab: "quiz", answers: [201, 229, 257], spots: [[148, 307, 41, 16, "quiz-fini"], [10, 307, 28, 16, "quiz-details"], BACK("quiz"), ...NAV] },
    "quiz-fini":         { tab: "quiz", spots: [BACK("quiz"), ...NAV] },
    "profil":            { tab: "profil", spots: [[12, 374, 176, 18, "dashboard"], [12, 400, 176, 18, "connexion"]] },
  };

  const t = (key) => TRANSLATIONS[document.documentElement.lang]?.[key] || TRANSLATIONS.fr[key] || "";
  const nameOf = (id) => t("mm_n_" + id.replace(/-/g, "_"));

  const screen = phone.querySelector(".ph-screen");
  const spots  = phone.querySelector(".ph-spots");
  const title  = document.getElementById("ph-title");
  const text   = document.getElementById("ph-text");
  const tabs   = [...document.querySelectorAll("[data-screen]")];
  const images = {};
  let current = null, tour = 0, step = 0;

  function image(id) {
    if (!images[id]) {
      const img = new Image();
      img.src = PATH + id + ".webp";
      img.alt = "";
      img.draggable = false;
      images[id] = img;
    }
    return images[id];
  }

  function place(el, [x, y, w, h]) {
    el.style.left   = x / 2 + "%";
    el.style.width  = w / 2 + "%";
    el.style.top    = y / 4.348 + "%";
    el.style.height = h / 4.348 + "%";
  }

  function spotFor(def, main) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ph-spot" + (main ? " main" : "");
    b.setAttribute("aria-label", nameOf(def[4]));
    place(b, def);
    b.addEventListener("click", () => { stopTour(); show(def[4], true); });
    return b;
  }

  // Réponses du quiz : un contour marque le choix, comme dans l'application
  function answerFor(y, i) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ph-spot ph-answer";
    b.setAttribute("aria-label", t("mm_answer") + " " + "ABC"[i]);
    b.setAttribute("aria-pressed", "false");
    place(b, [12, y, 176, 18]);
    b.addEventListener("click", () => {
      stopTour();
      spots.querySelectorAll(".ph-answer").forEach((a) => a.setAttribute("aria-pressed", String(a === b)));
    });
    return b;
  }

  function show(id, focus) {
    if (id === current) return;
    const s = SCREENS[id];
    current = id;

    const img = image(id);
    [...screen.children].forEach((old) => {
      old.classList.remove("on");
      setTimeout(() => { if (images[current] !== old) old.remove(); }, 320);
    });
    screen.append(img);
    void img.offsetWidth; // relance la transition
    img.classList.add("on");

    spots.replaceChildren(
      ...(s.answers || []).map(answerFor),
      ...s.spots.filter((d) => d[4] !== id).map((d, i) => spotFor(d, i === 0))
    );
    title.textContent = nameOf(id);
    text.textContent  = t("mm_t_" + s.tab);
    tabs.forEach((b) => b.setAttribute("aria-pressed", String(SCREENS[b.dataset.screen].tab === s.tab)));
    if (focus) spots.querySelector("button")?.focus({ preventScroll: true });
    s.spots.forEach((d) => image(d[4])); // prépare les écrans suivants
  }

  function stopTour() {
    clearInterval(tour);
    tour = 0;
    phone.classList.add("touched");
  }

  tabs.forEach((b) => b.addEventListener("click", () => { stopTour(); show(b.dataset.screen); }));
  phone.addEventListener("focusin", stopTour);

  show(TOUR[0]);
  if (!REDUCED) {
    tour = setInterval(() => {
      if (document.hidden) return;
      step = (step + 1) % TOUR.length;
      show(TOUR[step]);
    }, TOUR_MS);

    // Le téléphone suit la souris, et se redresse quand on va le toucher
    const hero = phone.closest("section");
    if (matchMedia("(hover: hover)").matches) {
      hero.addEventListener("pointermove", (e) => {
        const r = phone.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) / innerWidth;
        const dy = (e.clientY - r.top - r.height / 2) / innerHeight;
        const near = phone.matches(":hover") ? 0.25 : 1;
        phone.style.setProperty("--ry", (-16 + dx * -26) * near + "deg");
        phone.style.setProperty("--rx", (5 - dy * 16) * near + "deg");
      });
      hero.addEventListener("pointerleave", () => {
        phone.style.removeProperty("--ry");
        phone.style.removeProperty("--rx");
      });
    }
  }
})();
