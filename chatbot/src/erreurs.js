// Transforme les erreurs en réponses propres pour le visiteur.

// Erreur prévue : son message peut être montré au visiteur.
export class ErreurHttp extends Error {
    constructor(statut, message) {
        super(message);
        this.statut = statut;
    }
}

// Patron Décorateur : évite un try/catch dans chaque étape.
export const avecErreurs = (suite) => async (request, env) => {
    try {
        return await suite(request, env);
    } catch (e) {
        if (e instanceof ErreurHttp) {
            return Response.json({ erreur: e.message }, { status: e.statut });
        }
        // Bug imprévu : le détail reste dans le terminal.
        console.error(e);
        return Response.json({ erreur: "Erreur du serveur." }, { status: 500 });
    }
};
