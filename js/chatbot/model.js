// ============================================================
// js/chatbot/model.js — MODÈLE
// Les données et le serveur. Ne touche jamais à la page.
// ============================================================

const ChatModel = (() => {

  // ── Réglages ──────────────────────────────────────────────
  // En ligne : colle ici l'adresse du Worker Cloudflare.
  // Tant qu'elle est vide, le bouton reste caché sur le vrai site.
  const API_EN_LIGNE = "https://portfolio-chatbot.mohamedamineallet.workers.dev";
  const API_LOCALE   = "http://localhost:8787";
  const DELAI_MS     = 40000;
  const PROJETS      = ["drone", "budgets", "minimoodle"];

  const enLocal = location.protocol === "file:" || ["localhost", "127.0.0.1"].includes(location.hostname);
  const API = enLocal ? API_LOCALE : API_EN_LIGNE;

  // ── Page actuelle ─────────────────────────────────────────
  const page      = (location.pathname.match(/projects\/(\w+)/) || [])[1];
  const surProjet = PROJETS.includes(page);
  const sujet     = surProjet ? page : "home";

  // ── Mémoire de la visite ──────────────────────────────────
  const CLE_VU     = "cb-vu";
  const CLE_INVITE = "cb-invite-" + sujet;
  const lire  = (cle) => sessionStorage.getItem(cle) !== null;
  const noter = (cle) => sessionStorage.setItem(cle, "1");

  // ── Serveur ───────────────────────────────────────────────
  // Renvoie { texte } si tout va bien, sinon { erreur: clé de traduction }.
  async function demander(question) {
    try {
      const r = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
        signal: AbortSignal.timeout(DELAI_MS),
      });
      if (r.status === 429) return { erreur: "cb_err_limit" };

      const { reponse } = await r.json();
      if (!r.ok || !reponse) return { erreur: "cb_err" };
      return { texte: reponse.replace(/\*\*/g, "") }; // retire le gras Markdown
    } catch {
      return { erreur: "cb_err" }; // serveur éteint, trop lent, réponse illisible
    }
  }

  return {
    actif: Boolean(API),
    surProjet,
    sujet,
    demander,
    peutInviter:     () => !lire(CLE_VU) && !lire(CLE_INVITE),
    noterOuverture:  () => noter(CLE_VU),
    noterInvitation: () => noter(CLE_INVITE),
  };
})();
