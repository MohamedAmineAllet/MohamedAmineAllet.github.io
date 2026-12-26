// Tous les réglages du serveur, au même endroit.

export const CONFIG = {
    // Sites autorisés à utiliser le chatbot.
    // "null" = le site ouvert depuis ton PC. À enlever avant la mise en ligne.
    sites: ["https://mohamedamineallet.github.io", "null"],

    longueurMax: 500, // caractères par question

    gemini: {
        // Essayés dans l'ordre : le suivant prend le relais si le premier échoue.
        modeles: ["gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"],
        delaiMs: 15000,
        reglages: {
            maxOutputTokens: 2000,
            thinkingConfig: { thinkingLevel: "low" }
        }
    }
};
