# CampusFlow — Script de démonstration soutenance PFE

**Durée cible** : 8-10 minutes. Préparer **3 onglets navigateur** (admin, enseignant, étudiant) déjà loggués pour basculer rapidement.

## 0. Setup avant la soutenance (5 min en amont)

```bash
# Re-seeder pour avoir une base propre
cd api && php artisan migrate:fresh --seed --force

# Lancer les serveurs
php artisan serve   # terminal 1
cd ../web && npm run dev   # terminal 2

# Connecter dans 3 onglets navigateur :
# Onglet 1 — http://localhost:5173 — admin    (test@example.com / password)
# Onglet 2 — http://localhost:5173 — prof     (anis.hamdi@enseignant.test / password)
# Onglet 3 — http://localhost:5173 — étudiant (imen.trabelsi@etu.test / password)
```

## 1. Pitch d'ouverture (45 s)

> « CampusFlow est une plateforme web qui couvre 3 modules : **inscriptions**, **suivi des absences** et **vie étudiante** — pour 4 acteurs : administrateur, agent de scolarité, enseignant, étudiant.
> Stack : Laravel 12 + React 19 + MySQL 8, **API REST** uniquement côté backend, SPA côté frontend, **RBAC** via Spatie. Tests : ~400 backend + ~110 frontend, tous au vert. »

## 2. Module Inscriptions (2 min) — onglet **admin**

> « Le rôle admin gère la **structure académique**. »

1. **Sidebar → Étudiants** : montrer la liste paginée. Clique **"+ Nouveau"** → ouvrir le formulaire pour montrer les **10 champs requis** (nom, email, password, numéro, CIN, naissance, lieu, adresse, genre, téléphone). _Annuler_.
2. **Sidebar → Distribution** : montrer le formulaire :
   - Année 2025-2026 + Niveau L1 + Département Informatique → cliquer **"Distribuer"**.
   - _« L'algorithme assigne automatiquement les étudiants éligibles à des groupes de taille 25 par défaut, paramétrable via les settings. Idempotent : on peut re-cliquer sans casser. »_
3. **Sidebar → Groupes** : montrer le résultat de la distribution. Mentionner :
   - _« Modifier ou supprimer un groupe **détache** les inscriptions au lieu de les casser. La suppression est **bloquée en 422** si le groupe contient des séances, supports ou devoirs — message clair pour la scolarité. »_

## 3. Module Absences (3 min)

### a) Pointage (onglet **enseignant**)

> « L'enseignant gère ses propres séances. »

1. **Sidebar → Séances** ou bouton "Mes séances" : montrer le **planning hebdomadaire** avec filtre date.
2. Cliquer sur une séance future → page de **pointage**.
3. Pour 3 étudiants : cocher **Présent / Absent / Retard**. Cliquer **Enregistrer**. Toast vert.
4. Mentionner : _« Le contrôleur valide que **chaque étudiant pointé appartient bien au groupe de la séance** (anti-fraude). Idempotent : re-pointer met à jour, pas de doublons. »_

### b) Justification (onglet **étudiant**)

1. **Sidebar → Mes absences** → repérer une absence non justifiée → **"Justifier"**.
2. Saisir un motif + uploader un PDF de démo. Soumettre.
3. _« La justification apparaît avec le statut **En attente** côté étudiant ET dans la queue agent. »_

### c) Validation en masse (onglet **admin** ou agent)

1. **Sidebar → Espace scolarité** : montrer le dashboard avec les **4 KPIs** + queues.
2. Sur la queue "Justifications à valider" → cliquer le ✓ vert inline sur la justif fraîchement déposée.
3. Toast confirme. Le KPI décrémente en temps réel.
4. _« Alternative : `/justifications` → cocher plusieurs lignes → bouton "Approuver tout" en masse. »_

## 4. Module Activités (1 min) — onglet **admin**

1. **Sidebar → Événements** : "+ Nouveau" → titre, capacité, date.
2. Publier (set `published_at`). Mentionner : _« Annuler un événement déclenche une **notification** à tous les inscrits. »_
3. Onglet **étudiant** → **Événements** → s'inscrire. Capacité décrémente côté admin.

## 5. Bonus — Devoirs & notes (1 min) — onglet **enseignant**

1. **Sidebar → Devoirs et notes** → "+ Nouveau devoir" → matière, groupe, titre "Contrôle Chap 1", note max 20.
2. Cliquer le devoir → roster du groupe → saisir des notes.
3. Cliquer **"Publier"** → badge passe à vert.
4. Onglet **étudiant** → **Mes notes** → la note s'affiche, regroupée par matière, badge couleur selon performance.

## 6. Audit log (30 s) — onglet **admin**

1. **Sidebar → Étudiants** → bouton **"Historique"** sur une ligne (admin only).
2. Modale timeline : création, modifications avec **diff par champ avant/après**, IP, horodatage.
3. _« L'audit est polymorphe (table `audit_logs` générique) — extensible à n'importe quel modèle. »_

## 7. Closing (30 s)

> « Pour résumer :
> - **89 fichiers backend** (32 migrations, 25 contrôleurs, 60+ requests/resources)
> - **30 pages React** + composants partagés
> - **400+ tests backend, 110+ tests frontend** au vert
> - Architecture **slice-by-slice** : chaque module a sa migration → modèle → controller → resource → form-request → test, et côté frontend une feature folder avec api.js + page + test
> - Décisions documentées dans `.claude/memory/decisions.md` (override de la spec PFE pour le self-scheduling enseignant, MySQL/SQLite split, etc.)
>
> Questions ? »

## Plan B si quelque chose plante

| Problème | Solution rapide |
|---|---|
| Page blanche | F12 console → si erreur React, refresh ; si erreur API, vérifier que `php artisan serve` tourne |
| 401 inattendu | Se déconnecter, se reconnecter (cookie expiré) |
| Migration non appliquée | `php artisan migrate --force` (nouveau code arrivé sur main) |
| MySQL down | XAMPP Control Panel → démarrer MySQL |
| Vite ne recompile pas | Ctrl+C puis `npm run dev` à nouveau |

## Checklist 30 min avant

- [ ] `php artisan migrate:fresh --seed --force` exécuté
- [ ] `php artisan test` passe (vert)
- [ ] `npm test -- --run` passe (vert)
- [ ] `php artisan serve` tourne sur :8000
- [ ] `npm run dev` tourne sur :5173
- [ ] 3 onglets navigateurs déjà loggués (admin / prof / étudiant)
- [ ] Une justification déposée prête à valider
- [ ] Un devoir prêt à noter
- [ ] Wifi de secours / 4G en backup
- [ ] Slides + démo en local (en cas de coupure réseau, le déploiement Railway n'est pas critique)

Bonne soutenance.
