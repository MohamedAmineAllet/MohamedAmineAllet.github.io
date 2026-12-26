// Tous les réglages du serveur, au même endroit.

export const CONFIG = {
    // Sites autorisés à utiliser le chatbot.
    sites: ["https://mohamedamineallet.github.io"],

    // En plus, quand le serveur tourne sur ton PC. "null" = page ouverte par double-clic.
    sitesLocaux: ["null"],

    // Google exige la version payante de Gemini pour ces visiteurs :
    // Espace économique européen, Royaume-Uni et Suisse.
    paysBloques: [
        "AT", "BE", "BG", "CY", "CZ", "DE", "DK", "EE", "ES", "FI", "FR", "GR", "HR", "HU", "IE", "IS",
        "IT", "LI", "LT", "LU", "LV", "MT", "NL", "NO", "PL", "PT", "RO", "SE", "SI", "SK", "GB", "CH"
    ],

    longueurMax: 500, // caractères par question

    gemini: {
        // Du plus rapide au plus lent : le suivant prend le relais si le premier échoue.
        modeles: ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"],
        delaiMs: 8000,
        reglages: {
            maxOutputTokens: 2000,
            thinkingConfig: { thinkingLevel: "low" }
        }
    }
};
