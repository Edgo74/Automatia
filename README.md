# Automatia : page du test pizzerias

Landing page de l'assistant vocal pour pizzerias (Paris et petite couronne).

- `index.html` : la page (un seul fichier, sans build).
- `audio/prise-6.mp3` : l'appel de démonstration (pizzeria fictive).
- `api/rappel.js` : route Vercel `POST /api/rappel`, qui envoie la demande de rappel par e-mail (Resend).

Variables d'environnement à définir dans Vercel (jamais dans le code) : `RESEND_API_KEY`, `RAPPEL_TO`, et `RAPPEL_FROM` (facultatif).
