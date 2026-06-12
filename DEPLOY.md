# Déploiement Railway — CampusFlow

CampusFlow se déploie sur **Railway** en **2 services séparés** (api + web), avec une base **MySQL** managée par Railway.

## Architecture cible

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  web (SPA)   │───▶│  api (REST)  │───▶│   MySQL      │
│  serve dist  │    │  php -S      │    │  (Railway)   │
│  port $PORT  │    │  port $PORT  │    │              │
└──────────────┘    └──────────────┘    └──────────────┘
```

Les deux services ont leur propre `nixpacks.toml` (qui contient les commandes de build + start).

## Setup initial (une fois)

1. **Créer le projet Railway** depuis le repo GitHub `bechir-hvb/campusflow`.
2. **Service `api`** — root directory : `api/`. Railway détecte `nixpacks.toml`.
3. **Service `web`** — root directory : `web/`. Railway détecte `nixpacks.toml`.
4. **Plugin MySQL** — ajouter via "+ New" → "Database" → "Add MySQL".
5. **Variables d'environnement** (service `api`) — voir ci-dessous.

## Variables d'environnement

### Service `api` (Laravel)

| Variable | Valeur | Notes |
|---|---|---|
| `APP_NAME` | `CampusFlow` | |
| `APP_ENV` | `production` | |
| `APP_KEY` | `base64:…` | générer avec `php artisan key:generate --show` en local et copier |
| `APP_DEBUG` | `false` | **NE JAMAIS** mettre `true` en prod |
| `APP_URL` | `https://api-...up.railway.app` | URL du service api |
| `DB_CONNECTION` | `mysql` | |
| `DB_HOST` | `${{MySQL.MYSQL_PRIVATE_HOST}}` | référence Railway au plugin |
| `DB_PORT` | `${{MySQL.MYSQL_PORT}}` | |
| `DB_DATABASE` | `${{MySQL.MYSQL_DATABASE}}` | |
| `DB_USERNAME` | `${{MySQL.MYSQL_USER}}` | |
| `DB_PASSWORD` | `${{MySQL.MYSQL_PASSWORD}}` | |
| `SESSION_DRIVER` | `database` | les sessions sont persistées en DB |
| `SESSION_DOMAIN` | _(laisser vide)_ | cross-subdomain : ne pas fixer |
| `SESSION_SAME_SITE` | `none` | requis pour cookie cross-domain |
| `SESSION_SECURE_COOKIE` | `true` | obligatoire sur HTTPS |
| `SANCTUM_STATEFUL_DOMAINS` | `web-...up.railway.app` | URL du service web (sans https://) |
| `SPA_URL` | `https://web-...up.railway.app` | utilisé par les liens email password-reset |
| `MAIL_MAILER` | `smtp` (ou `log` pour test) | configurer un vrai SMTP pour la prod |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD` | _(SMTP)_ | ex : Mailtrap, SendGrid, Mailgun |
| `MAIL_FROM_ADDRESS` | `noreply@campusflow.tn` | |

### Service `web` (Vite SPA)

| Variable | Valeur | Notes |
|---|---|---|
| `VITE_API_URL` | `https://api-...up.railway.app` | URL du service api, intégrée au build |

⚠️ Si tu changes `VITE_API_URL`, **Railway doit rebuilder le service web** (pas un simple restart) — c'est intégré au bundle JS au moment du `npm run build`.

## Première mise en service

Une fois les services créés et les vars définies :

1. **Push sur `main`** → déclenche le déploiement automatique.
2. **Premier deploy de `api`** : `php artisan migrate --force` est dans le `start` cmd, donc les tables se créent au boot.
3. **Seeder une fois** (manuellement, via le shell Railway sur le service `api`) :
   ```bash
   php artisan db:seed --force
   ```
4. **Vérifier** : ouvrir `https://web-...up.railway.app`, se logger avec `bechir@meetjourney.ai` / `123456789`.

## Checklist post-deploy

- [ ] Login fonctionne (cookie défini, redirige vers Home)
- [ ] Liste étudiants charge (≥7 lignes seedées)
- [ ] Création étudiant fonctionne (test simple)
- [ ] Pointage prof fonctionne (depuis `anis.hamdi@enseignant.test`)
- [ ] Upload justification fonctionne (depuis `imen.trabelsi@etu.test`)
- [ ] Validation justification côté agent fonctionne
- [ ] **Mot de passe oublié** : email arrive dans l'inbox SMTP configuré (ou logs si `MAIL_MAILER=log`)
- [ ] Bulletin PDF s'imprime correctement (Print preview du navigateur)
- [ ] Pas de CORS/cookie error en console F12

## Troubleshooting

| Symptôme | Cause probable | Solution |
|---|---|---|
| 419 sur login | CSRF token mismatch | Vérifier `SANCTUM_STATEFUL_DOMAINS` = exact host du frontend |
| Cookie non posé après login | `SESSION_DOMAIN` mal réglé | Laisser vide pour cross-subdomain Railway |
| 500 sur n'importe quelle requête | `APP_KEY` manquante | Set `APP_KEY` puis redeploy |
| 404 React sur refresh | SPA routing | `serve -s` (déjà en place) doit servir `index.html` sur 404 |
| Email reset n'arrive pas | SMTP non configuré | Soit configurer un SMTP réel, soit `MAIL_MAILER=log` + `railway logs` |
| Migrations bloquent le boot | Migration cassée | `railway run --service api php artisan migrate:status` puis fix |
| Storage uploads vides après redeploy | Filesystem éphémère | Utiliser un bucket S3/R2 (variable `FILESYSTEM_DISK=s3`) |

## Domaines custom

1. Railway → service web → Settings → Networking → "Custom Domain" → ajouter `app.campusflow.tn` (par ex.).
2. Mettre à jour `SANCTUM_STATEFUL_DOMAINS` côté `api` pour inclure le nouveau domaine.
3. Mettre à jour `SPA_URL` côté `api` pour les emails.
4. Mettre à jour `VITE_API_URL` si tu mets l'api derrière un sous-domaine custom aussi → rebuild le web.

## Logs et monitoring

```bash
# Avec railway CLI installée :
railway login
railway link
railway logs --service api
railway logs --service web

# Shell dans le container api :
railway run --service api php artisan tinker
```

## Coûts Railway (ordre de grandeur)

- Hobby plan ($5/mois de crédit inclus) suffit pour la démo
- 2 services + 1 MySQL = ~$3-5/mois en idle
- Up upgrade en Pro plan si la démo doit rester 24/7 sur plusieurs mois
