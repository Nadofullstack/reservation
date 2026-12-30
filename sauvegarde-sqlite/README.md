# Réservation du salon de tresses

- `frontend` : le site (React, TypeScript, Vite)
- `backend` : l'API (Node.js 24 ou plus, Express, SQLite intégré à Node)

## Démarrer

Une seule fois :

    cd backend
    npm install
    npm run create-admin
    cd ../frontend
    npm install

Ensuite, dans deux terminaux :

    cd backend  puis  npm run dev
    cd frontend puis  npm run dev

Le site est sur http://localhost:5173 et l'espace du salon sur http://localhost:5173/admin.

Pendant le développement, tout se met à jour tout seul :
- le serveur (backend) redémarre avec **nodemon** dès qu'un fichier de `src/` ou le `.env` change
  (réglages dans `backend/nodemon.json` ; taper `rs` puis Entrée pour forcer un redémarrage) ;
- le site (frontend) se rafraîchit avec **Vite** dès qu'un fichier de `frontend/src` change.

Mot de passe oublié : relancer `npm run create-admin` avec le même e-mail.

## Vérifier

    cd backend  : npm test, npm run typecheck
    cd frontend : npm run lint, npm run build

## Mettre en ligne

1. `npm run build` dans `frontend` : le backend sert alors aussi le site.
2. Copier `backend/.env.example` en `backend/.env`, mettre `NODE_ENV=production`,
   et `TRUST_PROXY=1` si un proxy HTTPS est placé devant.
3. `npm start` dans `backend`. Le HTTPS est obligatoire : sans lui, la connexion admin ne fonctionne pas.
4. Lancer une seule instance, sur un hébergement avec disque permanent.
5. Sauvegarder chaque jour `backend/data` (base, photos et vidéos), serveur arrêté ou avec
   `sqlite3 salon.db ".backup copie.db"`.

## Thèmes

- Le thème affiché dépend seulement des dates planifiées (`backend/src/domain/themes.ts`) : le retour au
  thème par défaut n'a besoin d'aucune tâche automatique.
- Une période vaut pour une année. L'écran Thèmes propose les prochaines dates de chaque fête.
- Pour ajouter une police : l'installer dans `frontend`, l'importer dans `index.css`, puis l'ajouter
  dans `frontend/src/lib/theme.ts` et `backend/src/domain/theme-presets.ts`.

## Calendrier et report

- Reporter confirme le rendez-vous et vérifie les horaires d'ouverture ;
  l'admin peut passer outre après un avertissement (`reschedule` dans `backend/src/domain/bookings.ts`).

## Rappels

- La page « À faire » liste les rendez-vous confirmés d'aujourd'hui et de demain. Le bouton ouvre WhatsApp
  avec le message prêt et marque le rappel comme envoyé ; le site ne peut pas savoir s'il est vraiment parti.

## Règles de réservation

Les règles sont dans `backend/src/domain/bookings.ts`, leurs délais se changent dans Réglages.

Les coiffures n'ont ni prix ni durée. Toutes les heures d'ouverture sont proposées, même si une autre cliente
a déjà demandé la même : c'est l'admin qui accepte ou refuse. Dans la base, les anciennes colonnes de prix et de
durée restent en place mais ne servent plus.
Les heures sont stockées en « heure du salon » (voir `backend/src/lib/time.ts`).

## Organisation du code

```
backend/src/
  server.ts          démarre le serveur
  create-admin.ts    crée le compte admin (npm run create-admin)
  app.ts             assemble tout : sécurité, routes, site
  db/                base SQLite (tables, migrations)
  domain/            règles du salon : réservations, coiffures, thèmes, réglages, horaires
  routes/            adresses de l'API, un fichier par partie (public, connexion, rendez-vous…)
  middleware/        sécurité, session admin, gestion des erreurs
  lib/               outils : dates, mots de passe, envoi de fichiers, validation
backend/test/        tests (npm test)

frontend/src/
  main.tsx, App.tsx  point d'entrée et liste des pages
  index.css, styles/ styles, un fichier par partie
  lib/               appels au serveur, dates, thèmes, animations
  components/        morceaux communs (champ, messages, tresses, image de couverture)
  site/              site des clientes : mise en page, pied de page, pages/, components/
  admin/             espace admin : Admin.tsx (menu), Login.tsx, et un dossier par page
                     (bookings, calendar, services, planning, themes, settings),
                     plus components/ (icônes, fenêtre) et lib/
```
