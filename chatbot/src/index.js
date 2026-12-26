// Point d'entrée du serveur : décrit le trajet d'une question, étape par étape.

import { avecCors } from "./cors.js";
import { avecErreurs } from "./erreurs.js";
import { lireQuestion, verifierLimite, verifierPays } from "./verifications.js";
import { demanderGemini } from "./gemini.js";

async function repondre(request, env) {
    verifierPays(request);
    const question = await lireQuestion(request);
    await verifierLimite(request, env.LIMITEUR);
    const reponse = await demanderGemini(question, env.GEMINI_API_KEY);
    return Response.json({ reponse });
}

export default {
    fetch: avecCors(avecErreurs(repondre))
};
