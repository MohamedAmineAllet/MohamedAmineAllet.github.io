// Vérifie la question et le visiteur avant d'appeler l'IA.

import { CONFIG } from "./config.js";
import { ErreurHttp } from "./erreurs.js";

export async function lireQuestion(request) {
    if (request.method !== "POST") {
        throw new ErreurHttp(405, "Utilise POST.");
    }

    let question;
    try {
        ({ question } = await request.json());
    } catch {
        throw new ErreurHttp(400, "Message illisible.");
    }

    if (typeof question !== "string" || !question.trim() || question.length > CONFIG.longueurMax) {
        throw new ErreurHttp(400, "La question est vide ou trop longue.");
    }
    return question;
}

// Cloudflare indique le pays du visiteur dans request.cf.
export function verifierPays(request) {
    if (CONFIG.paysBloques.includes(request.cf?.country)) {
        throw new ErreurHttp(451, "Le chatbot n'est pas offert dans ton pays.");
    }
}

// Le nombre de questions par minute se règle dans wrangler.jsonc.
export async function verifierLimite(request, limiteur) {
    const ip = request.headers.get("CF-Connecting-IP") ?? "inconnu";
    const { success } = await limiteur.limit({ key: ip });
    if (!success) {
        throw new ErreurHttp(429, "Trop de questions. Réessaie dans une minute.");
    }
}
