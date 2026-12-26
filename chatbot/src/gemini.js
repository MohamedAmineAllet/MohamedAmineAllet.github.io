// Tout ce qui concerne Gemini. Pour changer d'IA, seul ce fichier change.

import connaissances from "../connaissances.md";
import { CONFIG } from "./config.js";
import { ErreurHttp } from "./erreurs.js";

const { modeles, delaiMs, reglages } = CONFIG.gemini;

// Patron Chaîne de responsabilité : chaque modèle répond ou passe au suivant.
export async function demanderGemini(question, cle) {
    for (const modele of modeles) {
        try {
            return await appelerModele(modele, question, cle);
        } catch (e) {
            console.error(modele, e.message);
        }
    }
    throw new ErreurHttp(502, "Le chatbot n'est pas disponible pour le moment.");
}

async function appelerModele(modele, question, cle) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`;
    const r = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": cle },
        body: JSON.stringify({
            system_instruction: { parts: [{ text: connaissances }] },
            contents: [{ role: "user", parts: [{ text: question }] }],
            generationConfig: reglages
        }),
        signal: AbortSignal.timeout(delaiMs)
    });

    // Clé invalide, limite gratuite atteinte, modèle surchargé...
    if (!r.ok) {
        throw new Error(`Gemini ${r.status} : ${await r.text()}`);
    }
    return extraireTexte(await r.json());
}

// Garde le texte de la réponse, sans la réflexion du modèle.
function extraireTexte(data) {
    const morceaux = data.candidates?.[0]?.content?.parts ?? [];
    const texte = morceaux.filter(p => p.text && !p.thought).map(p => p.text).join("");
    if (!texte) {
        throw new Error("Gemini n'a renvoyé aucun texte.");
    }
    return texte;
}
