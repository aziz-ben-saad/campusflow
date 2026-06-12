# CampusFlow

Plateforme de gestion universitaire — projet de fin d'études (PFE) réalisé chez **Tac-Tic** (Parc Technologique El Ghazala, Tunisie).

CampusFlow couvre **3 modules core** (Inscriptions, Suivi des absences, Activités socio-culturelles) pour **4 acteurs** (Administrateur, Agent de scolarité, Enseignant, Étudiant).

## Stack technique

| Layer | Technologie |
|---|---|
| Backend | PHP **Laravel 12** — API REST uniquement |
| Auth | **Laravel Sanctum** (SPA token auth) |
| Authorization | **Spatie laravel-permission** (RBAC par rôle) |
| Frontend | **React 19** (Vite) — SPA, React Router, Axios |
| Data fetching | **TanStack Query 5** |
| Styling | **Tailwind CSS 4** |
| Database | **MySQL 8** (dev/prod) — SQLite in-memory pour les tests |
| Tests | **Pest/PHPUnit** (backend) + **Vitest/RTL** (frontend) |

## Pré-requis

- **PHP 8.2+** (avec extensions `pdo_mysql`, `mbstring`, `openssl`, `gd`)
- **Composer 2.x**
- **Node.js 20+** + npm
- **MySQL 8** (ou XAMPP sous Windows)

## Installation

```bash
# 1. Cloner
git clone https://github.com/bechir-hvb/campusflow.git
cd campusflow

# 2. Backend
cd api
composer install
cp .env.example .env
php artisan key:generate
# Créer la base "campusflow" dans MySQL puis :
php artisan migrate --seed --force

# 3. Frontend
cd ../web
npm install
```

### Configuration `.env`

Les valeurs par défaut de `api/.env.example` sont pré-câblées pour XAMPP local (MySQL `root` sans password, base `campusflow`). Adapte si nécessaire :

```env
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=campusflow
DB_USERNAME=root
DB_PASSWORD=

SESSION_DRIVER=database
SESSION_DOMAIN=localhost
SESSION_SAME_SITE=lax

# Email (dev — log dans storage/logs/laravel.log au lieu d'envoyer) :
MAIL_MAILER=log
```

## Lancer

Dans deux terminaux :

```bash
# Terminal 1 — backend (port 8000)
cd api && php artisan serve

# Terminal 2 — frontend (port 5173)
cd web && npm run dev
```

Ouvrir http://localhost:5173.

## Comptes de démo

Tous créés par les seeders (`php artisan migrate --seed`).

| Rôle | Email | Mot de passe |
|---|---|---|
| Admin | `bechir@meetjourney.ai` | `123456789` |
| Admin (alt) | `test@example.com` | `password` |
| Enseignant | `anis.hamdi@enseignant.test` | `password` |
| Enseignant (alt) | `faten.bensalah@enseignant.test` | `password` |
| Étudiant L1-INFO-A | `imen.trabelsi@etu.test` | `password` |
| Étudiant L2-INFO-GL-A | `mohamed.benali@etu.test` | `password` |
| Étudiant L1-GC-A | `salma.mansouri@etu.test` | `password` |
| _(autres)_ | `yassine.khaled@etu.test`, `nour.bouzidi@etu.test`, `karim.ferchichi@etu.test`, `sarra.mejri@etu.test` | `password` |

Pour créer un compte agent, passe par le compte admin → **Étudiants/Enseignants** ne suffit pas (Spatie permission), utilise tinker :

```bash
cd api
php artisan tinker --execute='
$u = App\Models\User::factory()->create(["name"=>"Agent Demo","email"=>"agent@scol.test","password"=>bcrypt("password")]);
$u->assignRole("agent");'
```

## Tests

```bash
# Backend (≈400 tests, ~30s)
cd api && php artisan test

# Frontend (≈110 tests, ~20s)
cd web && npm test -- --run
```

## Architecture

### Modules

1. **Inscriptions** — création des étudiants, dossiers académiques, tronc commun → spécialité, distribution automatique en groupes (taille paramétrable, défaut 25)
2. **Suivi des absences** — pointage par séance, justifications avec pièce jointe, validation par scolarité, statistiques agrégées
3. **Activités socio-culturelles** — actualités + événements avec inscriptions/désinscriptions, capacité

### Acteurs et leurs surfaces

| Acteur | Surface principale |
|---|---|
| **Administrateur** | structure académique CRUD complète, distribution groupes, settings, audit logs, gestion enseignants |
| **Agent de scolarité** | dossiers étudiants, validation justifications, publication news/events, dashboard `/agent/dashboard` |
| **Enseignant** | `/me/sessions` (planning + pointage), supports de cours, devoirs/notes, self-scheduling de séances |
| **Étudiant** | `/me` (dashboard), `/me/schedule` (semaine), `/me/absences` (justifs), `/me/grades` (notes), `/me/events` (inscriptions) |

### Arborescence

```
campusflow/
├── api/                  Laravel 12 (API REST seulement)
│   ├── app/Http/Controllers/Api/      Contrôleurs REST
│   ├── app/Models/                    Modèles Eloquent
│   ├── database/migrations/           Schéma versionné
│   ├── database/seeders/              Données de démo
│   ├── routes/api.php                 Source de vérité des endpoints
│   └── tests/Feature/                 Tests de feature (Pest/PHPUnit)
├── web/                  React 19 + Vite
│   ├── src/features/<module>/         Slices verticales (api.js + page + test)
│   ├── src/layout/                    Sidebar, Topbar, AppLayout
│   ├── src/ui/                        Composants partagés (Button, Modal, Card…)
│   └── src/lib/axios.js               Instance API partagée
├── .claude/                Mémoire du projet pour Claude Code (decisions, lessons, progress)
└── DEMO.md                 Script de démonstration pour la soutenance
```

## Documentation

- **[DEMO.md](DEMO.md)** — script de démo pas-à-pas pour la soutenance
- **[CLAUDE.md](CLAUDE.md)** — north star du projet (instructions, hiérarchie de vérité, anti-drift)
- **[.claude/memory/decisions.md](.claude/memory/decisions.md)** — décisions architecturales loggées
- **[.claude/rules/laravel.md](.claude/rules/laravel.md)** + **[react.md](.claude/rules/react.md)** — conventions slice-by-slice

## Déploiement

Configuration Railway dans `railway.json` (web service `serve`, api service `php artisan serve`).
URL prod : voir le projet Railway de l'organisation.

## Licence

Projet académique, usage non commercial.
