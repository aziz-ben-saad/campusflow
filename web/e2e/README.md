# E2E tests — CampusFlow

Tests end-to-end avec [Playwright](https://playwright.dev/), exécutés contre un environnement local ou la prod Railway.

## Pré-requis

1. Installer les navigateurs Playwright (une fois par machine) :
   ```bash
   npx playwright install --with-deps chromium
   ```

2. Démarrer le backend Laravel **avec une base seedée** :
   ```bash
   cd ../api
   php artisan migrate:fresh --seed --force
   php artisan serve
   ```

3. Démarrer le frontend Vite :
   ```bash
   cd ../web
   npm run dev
   ```

## Lancer les tests

```bash
# Mode CLI (par défaut sur localhost:5173)
npx playwright test

# Mode interactif avec UI Playwright
npx playwright test --ui

# Voir le navigateur en action
npx playwright test --headed

# Cibler la prod Railway au lieu de localhost
E2E_BASE_URL=https://campusflow.up.railway.app npx playwright test
```

Le rapport HTML est généré dans `playwright-report/` après chaque run :

```bash
npx playwright show-report
```

## Structure

```
e2e/
├── auth.spec.js         Login / logout / mot de passe oublié
└── README.md            Ce fichier
```

## Ajouter un test

1. Créer `e2e/<feature>.spec.js`.
2. Importer `{ test, expect }` depuis `@playwright/test`.
3. Utiliser `page.getByRole`, `page.getByLabel`, etc. (pas de sélecteurs CSS si possible — tests plus stables).
4. Pour les flows multi-pages, garder un test = un parcours utilisateur cohérent.

## Conseils

- Ne pas réinitialiser la DB entre chaque test E2E : c'est trop lent. Seed une fois avant la suite.
- Si un test pollue les données (création d'étudiant par ex.), nettoyer dans un `afterEach` ou utiliser des emails/numbers uniques (`Date.now()`).
- En CI, on peut lancer les tests E2E **après** le déploiement réussi pour valider la prod.
