# Relais IA du portfolio

Cloudflare Worker `cv-gemini-relay`, appelé par l'assistant et l'analyse d'offre du portfolio.
URL : https://cv-gemini-relay.mohammedkella8.workers.dev — `GET /` répond un statut JSON, le portfolio envoie des `POST /` avec l'action `chat` ou `analyze-offer`.

Ce dossier contient **exactement le code déployé** (`src/worker.js`, `wrangler.jsonc`). Modifiez-le ici, puis déployez.

## Fonctionnement
- **Gemini d'abord** : modèles interrogés par vagues de deux en parallèle (`GEMINI_WAVES`), la première réponse valide l'emporte.
- **OpenRouter en secours** (`OPENROUTER_MODELS`) : un modèle gratuit d'abord, puis deux modèles payants peu coûteux (crédit OpenRouter).
- Budget total de 25 s (le portfolio abandonne à 30 s), 8 s par appel.
- Seules les origines `https://medbk1997.github.io` et `http://localhost:8000` sont acceptées ; taille des messages limitée.
- Les faits du CV sont dans `SYSTEM_PROMPT` : **les mettre à jour à chaque changement du CV** (le CV fait foi).

## Clés (secrets Cloudflare, jamais dans Git ni dans une conversation)
- `GEMINI_API_KEY` : clé Google AI Studio (https://aistudio.google.com/apikey)
- `OPENROUTER_API_KEY` : clé OpenRouter (https://openrouter.ai/keys)

Tableau de bord Cloudflare : **Workers & Pages → `cv-gemini-relay` → Settings → Variables and Secrets**.

## Déployer
Depuis ce dossier :
```
npx wrangler login
npx wrangler deploy
```

## Tester sans déployer
```
npx wrangler dev --remote --port 8787 --var DEV_ORIGIN:http://localhost:8787
```
puis envoyer les requêtes avec l'en-tête `Origin: http://localhost:8787`. Ajouter `--var DEV_SKIP_GEMINI:1` pour tester uniquement le secours OpenRouter.

Les questions et le texte d'une offre sont transmis à Google Gemini ou à OpenRouter : ne pas y coller de données personnelles ou confidentielles.
