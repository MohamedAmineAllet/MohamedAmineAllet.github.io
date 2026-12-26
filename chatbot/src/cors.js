// Autorise seulement nos sites à utiliser le serveur.
// Patron Décorateur : entoure une fonction pour lui ajouter un comportement.

import { CONFIG } from "./config.js";

function estAutorise(site, request) {
    const enLocal = ["localhost", "127.0.0.1"].includes(new URL(request.url).hostname);
    return CONFIG.sites.includes(site) || (enLocal && CONFIG.sitesLocaux.includes(site));
}

export const avecCors = (suite) => async (request, env) => {
    const site = request.headers.get("Origin");
    if (!estAutorise(site, request)) {
        return Response.json({ erreur: "Site non autorisé." }, { status: 403 });
    }

    // OPTIONS : le navigateur demande la permission avant d'envoyer la question.
    const reponse = request.method === "OPTIONS"
        ? new Response(null, { status: 204 })
        : await suite(request, env);

    reponse.headers.set("Access-Control-Allow-Origin", site);
    reponse.headers.set("Access-Control-Allow-Headers", "Content-Type");
    return reponse;
};
