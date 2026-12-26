import connaissances from "./connaissances.md";

const MODELES = ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"];

async function demanderGemini(question, cle) {
    // On essaie chaque modèle jusqu'à ce que l'un d'eux réponde
    for (const modele of MODELES) {
        try {
            return await appelerModele(modele, question, cle);
        } catch (e) {
            console.error(modele, e.message);
        }
    }
    throw new Error("Aucun modèle disponible.");
}

async function appelerModele(modele, question, cle) {
    // On envoie tes connaissances + la question
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modele}:generateContent`;
    const r = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": cle },
        body: JSON.stringify({
            system_instruction: { parts: [{ text: connaissances }] },
            contents: [{ role: "user", parts: [{ text: question }] }],
            generationConfig: {
                maxOutputTokens: 2000,
                thinkingConfig: { thinkingLevel: "low" }
            }
        })
    });

    // Clé invalide, limite gratuite atteinte...
    if (!r.ok) {
        throw new Error(`Gemini ${r.status} : ${await r.text()}`);
    }

    // On garde le texte de la réponse, sans la réflexion du modèle
    const data = await r.json();
    const morceaux = data.candidates?.[0]?.content?.parts ?? [];
    const texte = morceaux.filter(p => p.text && !p.thought).map(p => p.text).join("");
    if (!texte) {
        throw new Error("Gemini n'a renvoyé aucun texte.");
    }
    return texte;
}

// Les sites où le chatbot peut être utilisés.

const SITES = ["https://mohamedamineallet.github.io", "null"]
export default{
    async fetch(request, env) {
        const site = request.headers.get("Origin");
        if(!SITES.includes(site)){
            return Response.json({erreur: "Site non autorisé."}, {status: 403});
        }
        const reponse = request.method == "OPTIONS"
            ? new Response(null, {status: 204})
            : await repondre(request, env);
        reponse.headers.set("Access-Control-Allow-Origin", site);
        reponse.headers.set("Access-Control-Allow-Headers", "Content-Type");
        return reponse;
    }
}

async function repondre(request, env) {
        // 1. On accepte seulement les messages envoyés (POST)
        if(request.method != "POST"){
            return Response.json(
                {erreur: "Utilise POST."},
                {status: 405});
        }

        //2. On lit la question.
        let question;
        try {
            ({question} = await request.json());
        } catch {
            return Response.json(
                {erreur: "Message illisible."},
                {status: 400})
        }

        // 3. On refuse les questions trop longues.
        if(typeof question != "string" || !question.trim() || question.length > 500){
            return Response.json({erreur:"La question est vide ou trop longue."},{status:400});
        }

        // 4. Limite de 5 questions par minute par visiteur.

        const ip = request.headers.get("CF-Connecting-IP") ?? "inconnu";
        const { success } = await env.LIMITEUR.limit({ key: ip });
        if(!success){
            return Response.json({erreur:"Trop de questions. Réessaie dans une minute."},{status:429});
        }

        // 5. La réponse.
        try {
            const reponse = await demanderGemini(question, env.GEMINI_API_KEY);
            return Response.json({reponse});
        } catch (e) {
            console.error(e.message);
            return Response.json({erreur: "Le chatbot n'est pas disponible pour le moment."}, {status: 502});
        }
    }
