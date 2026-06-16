# 📊 Diagrammes UML Corrigés - Sprint 1

## Vue d'ensemble

Ce document contient les corrections détaillées des 3 diagrammes de classes du Sprint 1:
1. **Authentification**
2. **Ajouter Étudiant**
3. **Affecter Étudiant à Groupe**

---

# 1. DIAGRAMME DE CLASSES: AUTHENTIFICATION (Corrigé)

## Entités & Relations

```
┌─────────────────────────────────────────────┐
│         <<boundary>>                        │
│  InterfaceAuthentification                  │
├─────────────────────────────────────────────┤
│ - login: String                             │
│ - motDePasse: String                        │
├─────────────────────────────────────────────┤
│ + saisirLogin()                             │
│ + saisirMotDePasse()                        │
│ + validerFormulaire()                       │
│ + afficherErreur(message: String)           │
└─────────────────────────────────────────────┘
            ↓ utilise
┌─────────────────────────────────────────────┐
│         <<control>>                         │
│  AuthController                             │
├─────────────────────────────────────────────┤
│ + verifyIdentifiants(login, mdp)            │
│ + verifyChamps(login, mdp)                  │
│ + verifyUser(login): User                   │
│ + verify2FA(user, code): Boolean            │
│ + generateSanctumToken(user): String        │
│ + redigerSelonRole(role): Dashboard         │
│ + retournerErreurAuthentification()         │
│ + logout(user)                              │
│ + resetPassword(email)                      │
│ + verifyResetToken(token)                   │
│ + updatePassword(user, newPassword)         │
└─────────────────────────────────────────────┘
            ↓ récupère/utilise
┌─────────────────────────────────────────────┐
│         <<entity>>                          │
│  User                                       │
├─────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                    │
│ - name: String (max 255)                    │
│ - email: String (unique)                    │
│ - password: String (encrypted)              │
│ - role: Enum [admin, agent, teacher,       │
│           student] *NEW*                    │
│ - email_verified_at: Timestamp (nullable)   │
│ - two_factor_secret: String (nullable)      │
│ - two_factor_enabled: Boolean               │
│ - avatar_url: String (nullable)             │
│ - last_login_at: Timestamp (nullable)       │
│ - is_active: Boolean (default true)         │
│ - created_at: Timestamp                     │
│ - updated_at: Timestamp                     │
├─────────────────────────────────────────────┤
│ + verifyIdentifiants(email, password)       │
│ + getRole(): String                         │
│ + hasRole(role): Boolean                    │
│ + setup2FA(): String (secret)               │
│ + confirm2FA(code): Boolean                 │
│ + disable2FA()                              │
│ + uploadAvatar(file)                        │
│ + deleteAvatar()                            │
│ + updateLastLogin()                         │
│ + creerEtudiant(data) *NEW*                 │
│ + creerEnseignant(data) *NEW*               │
└─────────────────────────────────────────────┘
            ↓ affiche selon rôle
┌─────────────────────────────────────────────┐
│         <<boundary>>                        │
│  Dashboard (abstract)                       │
├─────────────────────────────────────────────┤
│ - user: User                                │
│ - role: String                              │
├─────────────────────────────────────────────┤
│ + afficherTableauBord()                     │
│ + getKPIs(): Array                          │
└─────────────────────────────────────────────┘
         ↙          ↓          ↘
┌────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│StudentDash │ │TeacherDash   │ │AdminDash     │ │AgentDash     │
├────────────┤ ├──────────────┤ ├──────────────┤ ├──────────────┤
│+ nextSession│ │+ mySessions  │ │+ userStats   │ │+ pendingJustif│
│+ myGrades  │ │+ myStudents  │ │+ auditLogs   │ │+ pendingCerts │
│+ news      │ │+ marking     │ │+ settings    │ │+ pendingDevoirs│
│+ myEvents  │ │+ materials   │ │+ structure   │ │+ stats        │
└────────────┘ └──────────────┘ └──────────────┘ └──────────────┘

┌─────────────────────────────────────────────┐
│         <<entity>>                          │
│  PersonalAccessToken (Sanctum)  *NEW*       │
├─────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                    │
│ - user_id: UUID (Foreign Key → User)        │
│ - name: String (tokenable_type)                 │
│ - token: String (hashed)                    │
│ - abilities: JSON (scopes)                  │
│ - last_used_at: Timestamp (nullable)        │
│ - created_at: Timestamp                     │
│ - updated_at: Timestamp                     │
├─────────────────────────────────────────────┤
│ + generate(): String                        │
│ + validate(token): Boolean                  │
│ + revoke()                                  │
│ + markUsed()                                │
└─────────────────────────────────────────────┘
         ↑ lié à
         User (1 user --* many tokens)

┌─────────────────────────────────────────────┐
│         <<entity>>                          │
│  Session (Database)  *NEW*                  │
├─────────────────────────────────────────────┤
│ - id: String (Primary Key)                  │
│ - user_id: UUID (nullable, Foreign Key)     │
│ - ip_address: String (nullable)             │
│ - user_agent: String (nullable)             │
│ - payload: LongText (encrypted)             │
│ - last_activity: Timestamp                  │
│ - created_at: Timestamp                     │
│ - updated_at: Timestamp                     │
├─────────────────────────────────────────────┤
│ + store(data)                               │
│ + retrieve(id)                              │
│ + destroy(id)                               │
│ + gc(lifetime)                              │
└─────────────────────────────────────────────┘
         ↑ lié à
         User (1 user --* many sessions)
```

### Relations (Corrected):
- **AuthController** 1 ↔ * User (1 controller gère N users)
- **InterfaceAuthentification** → AuthController (utilise)
- **User** 1 ↔ * PersonalAccessToken (Sanctum - 1 user a N tokens)
- **User** 1 ↔ * Session (1 user peut avoir N sessions DB)
- **AuthController** → Dashboard (redirige selon rôle)
- **Dashboard** est abstract, héritée par StudentDash, TeacherDash, AdminDash, AgentDash

---

# 2. DIAGRAMME DE CLASSES: AJOUTER ÉTUDIANT (Corrigé)

## Entités & Relations

```
┌──────────────────────────────────────────────┐
│         <<boundary>>                         │
│  InterfaceGestionEtudiants                   │
├──────────────────────────────────────────────┤
│ - formData: Object                           │
│ - errorMessages: Array                       │
├──────────────────────────────────────────────┤
│ + saisirInformationsEtudiant()               │
│ + verifierChamps()                           │
│ + afficherMessageErreur(msg)                 │
│ + afficherMessageSucces(msg)                 │
│ + rafraichirListeEtudiants()                 │
│ + importerFichierCSV()                       │
└──────────────────────────────────────────────┘
             ↓ utilise
┌──────────────────────────────────────────────┐
│         <<control>>                          │
│  EtudiantController                          │
├──────────────────────────────────────────────┤
│ + ajouterEtudiant(data): Student             │
│ + modifierEtudiant(id, data): Student        │
│ + supprimerEtudiant(id): Boolean             │
│ + consulterEtudiant(id): Student             │
│ + verifierExistence(email, cin): Boolean     │
│ + verifierChamps(data): Boolean              │
│ + creerDossier(student, academicData)        │
│ + importerEtudiants(file): Array             │
│ + exporterEtudiants(): CSV                   │
│ + afficherMessageErreur(msg)                 │
│ + retournerSuccesAjout()                     │
└──────────────────────────────────────────────┘
             ↓ crée/utilise
┌──────────────────────────────────────────────┐
│         <<entity>>                           │
│  User (Linked)                               │
├──────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                     │
│ - name: String                               │
│ - email: String (unique)                     │
│ - password: String (encrypted)               │
│ - role: Enum = "student"                     │
│ - email_verified_at: Timestamp (nullable)    │
│ - is_active: Boolean                         │
│ - created_at: Timestamp                      │
│ - updated_at: Timestamp                      │
├──────────────────────────────────────────────┤
│ + hasStudentRecord(): Boolean                │
│ + getStudentRecord(): Student                │
└──────────────────────────────────────────────┘
         ↓ 1:1 lien (au moins 1)
┌──────────────────────────────────────────────┐
│         <<entity>>                           │
│  Student (NEW Complete Structure)            │
├──────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                     │
│ - user_id: UUID (Foreign Key → User)         │
│ - first_name: String (max 255)               │
│ - last_name: String (max 255)                │
│ - email: String (unique)                     │
│ - cin: String (unique, carte d'identité)     │
│ - phone: String (nullable)                   │
│ - birth_date: Date                           │
│ - gender: Enum [M, F, Other] (nullable)      │
│ - nationality: String (nullable)             │
│ - status: Enum [active, inactive, graduated] │
│ - address: String (nullable)                 │
│ - city: String (nullable)                    │
│ - postal_code: String (nullable)             │
│ - created_at: Timestamp                      │
│ - updated_at: Timestamp                      │
├──────────────────────────────────────────────┤
│ + verifierExistence(email, cin): Boolean     │
│ + creerEtudiant(donneesPers): Student        │
│ + retournerEtudiantCree()                    │
│ + getDossiers(): Array<DossierEtudiant>      │
│ + getEnrollments(): Array<Enrollment>        │
│ + getAbsences(): Array<Absence>              │
│ + getGrades(): Array<Grade>                  │
│ + getEnrolledGroups(): Array<ClassGroup>     │
│ + getCurrentYear(): AcademicYear             │
└──────────────────────────────────────────────┘
         ↓ 1:* (1 étudiant → N dossiers/années)
┌──────────────────────────────────────────────┐
│         <<entity>>                           │
│  DossierEtudiant (Academic Record)           │
├──────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                     │
│ - student_id: UUID (FK → Student)            │
│ - academic_year_id: UUID (FK → AcademicYear)│
│ - department_id: UUID (FK → Department)      │
│ - specialty_id: UUID (nullable, FK)          │
│ - level_id: UUID (FK → Level)                │
│ - class_group_id: UUID (nullable, FK)        │
│ - enrollment_status: Enum [pending, active,  │
│                           completed, dropped]│
│ - gpa: Float (moyenne générale, nullable)    │
│ - status: Enum [active, inactive]            │
│ - enrollment_date: Date                      │
│ - created_at: Timestamp                      │
│ - updated_at: Timestamp                      │
├──────────────────────────────────────────────┤
│ + creerDossier(data): DossierEtudiant        │
│ + retournerDossierCree()                     │
│ + getStudent(): Student                      │
│ + getEnrollment(): Enrollment                │
│ + calculateGPA(): Float                      │
│ + updateGPA()                                │
│ + getTranscript(): Array<Grade>              │
└──────────────────────────────────────────────┘
         ↓ 1:1 (un dossier = une inscription)
┌──────────────────────────────────────────────┐
│         <<entity>>                           │
│  Enrollment (Association) *NEW KEY*          │
├──────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                     │
│ - student_id: UUID (FK → Student)            │
│ - class_group_id: UUID (FK → ClassGroup)     │
│ - academic_year_id: UUID (FK → AcademicYear)│
│ - enrollment_date: Date                      │
│ - enrollment_status: Enum [active,           │
│                           completed, dropped]│
│ - created_at: Timestamp                      │
│ - updated_at: Timestamp                      │
├──────────────────────────────────────────────┤
│ + enrollStudent(student, group, year)        │
│ + unenrollStudent()                          │
│ + getStudent(): Student                      │
│ + getClassGroup(): ClassGroup                │
│ + getGrades(): Array<Grade>                  │
│ + updateStatus(newStatus)                    │
└──────────────────────────────────────────────┘
         ↓ utilise (many:1)
┌──────────────────────────────────────────────┐
│         <<entity>>                           │
│  ClassGroup                                  │
├──────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                     │
│ - name: String (ex: L1-INFO-A)               │
│ - level_id: UUID (FK → Level)                │
│ - specialty_id: UUID (FK → Specialty)        │
│ - academic_year_id: UUID (FK → AcademicYear)│
│ - capacity: Integer (max students)           │
│ - head_teacher_id: UUID (nullable, FK)       │
│ - current_size: Integer (computed)           │
│ - status: Enum [active, archived]            │
│ - created_at: Timestamp                      │
│ - updated_at: Timestamp                      │
├──────────────────────────────────────────────┤
│ + verifierCapaciteGroupe(): Boolean          │
│ + retournerCapaciteGroupe(): Integer         │
│ + getEnrolledStudents(): Array<Student>      │
│ + getCurrentSize(): Integer                  │
│ + isFullCapacity(): Boolean                  │
│ + addStudent(student): Boolean               │
│ + removeStudent(student): Boolean            │
│ + getAverageMark(): Float                    │
│ + getAbsenceStats(): Object                  │
└──────────────────────────────────────────────┘

┌──────────────────────────────────────────────┐
│         <<boundary>>                         │
│  ListeEtudiants (View)                       │
├──────────────────────────────────────────────┤
│ - etudiants: Array<Student>                  │
│ - filtres: Object                            │
│ - pagination: Object                         │
├──────────────────────────────────────────────┤
│ + afficherListeEtudiants()                   │
│ + rafraichirListe()                          │
│ + filtrerParNom(nom)                         │
│ + filtrerParDepartement(dept)                │
│ + trierPar(colonne)                          │
│ + paginer(pageNum)                           │
│ + exporterCSV()                              │
└──────────────────────────────────────────────┘

┌──────────────────────────────────────────────┐
│         <<entity>>                           │
│  AcademicYear                                │
├──────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                     │
│ - name: String (ex: 2024/2025)               │
│ - start_date: Date                           │
│ - end_date: Date                             │
│ - is_current: Boolean                        │
│ - status: Enum [planning, active, closed]    │
│ - created_at: Timestamp                      │
│ - updated_at: Timestamp                      │
├──────────────────────────────────────────────┤
│ + getCurrent(): AcademicYear                 │
│ + isActive(): Boolean                        │
│ + getDossiers(): Array<DossierEtudiant>      │
└──────────────────────────────────────────────┘
```

### Relations (Corrected):
- **User** 1 ↔ 1 Student (1 user student = 1 student record)
- **Student** 1 ↔ * DossierEtudiant (1 étudiant → N dossiers sur N années)
- **DossierEtudiant** ↔ 1 Enrollment (chaque dossier = 1 inscription)
- **Enrollment** * ↔ 1 ClassGroup (N inscriptions → 1 groupe)
- **Enrollment** * ↔ 1 AcademicYear (N inscriptions → 1 année)
- **EtudiantController** → Student + DossierEtudiant + Enrollment

---

# 3. DIAGRAMME DE CLASSES: AFFECTER ÉTUDIANT À GROUPE (Corrigé)

## Entités & Relations

```
┌────────────────────────────────────────────┐
│         <<boundary>>                       │
│  InterfaceAffectationGroupe                │
├────────────────────────────────────────────┤
│ - idEtudiant: UUID                         │
│ - idGroupe: UUID                           │
├────────────────────────────────────────────┤
│ + selectionnerEtudiantEtGroupe()            │
│ + verifierChamps()                          │
│ + afficherMessageErreur(msg)                │
│ + afficherSucces(msg)                       │
│ + raffraichirListeAffectations()             │
└────────────────────────────────────────────┘
            ↓ utilise
┌────────────────────────────────────────────┐
│         <<control>>                        │
│  AffectationController                     │
├────────────────────────────────────────────┤
│ + affecterGroupe(idEtudiant, idGroupe)     │
│ + desaffecterEtudiant(idEtudiant)          │
│ + changerGroupe(idEtudiant, oldId, newId) │
│ + verifierEtudiant(idEtudiant): Boolean    │
│ + verifierExistenceEtudiant(id): Boolean   │
│ + verifierCapaciteGroupe(idGroupe)         │
│ + verifierDuplicata(idEtudiant, idGroupe)  │
│ + distribuerAutomatiquement(groupes)       │
│ + affectationReussie()                     │
│ + affectationEchouee()                     │
│ + retournerErreurAffectation()              │
│ + retournerAffectationReussie()             │
└────────────────────────────────────────────┘
            ↓ utilise/modifie
┌────────────────────────────────────────────┐
│         <<entity>>                         │
│  Student (Unified Structure)               │
├────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                   │
│ - user_id: UUID (FK → User)                │
│ - first_name: String                       │
│ - last_name: String                        │
│ - email: String (unique)                   │
│ - cin: String (unique)                     │
│ - phone: String (nullable)                 │
│ - birth_date: Date                         │
│ - gender: Enum [M, F, Other] (nullable)    │
│ - status: Enum [active, inactive]          │
│ - created_at: Timestamp                    │
│ - updated_at: Timestamp                    │
├────────────────────────────────────────────┤
│ + verifierEtudiant(id): Boolean             │
│ + retournerEtudiant()                       │
│ + getClassGroup(): ClassGroup               │
│ + getEnrollments(): Array<Enrollment>       │
│ + getEnrolledGroups(): Array<ClassGroup>    │
│ + getCurrentGroup(): ClassGroup             │
│ + affecterGroupe(idGroupe)                  │
│ + desaffecterGroupe()                       │
│ + changerGroupe(newGroupId)                 │
└────────────────────────────────────────────┘
         ↓ 1:* via Enrollment
┌────────────────────────────────────────────┐
│         <<entity>>                         │
│  Enrollment (Junction Table) *KEY*         │
├────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                   │
│ - student_id: UUID (FK → Student)          │
│ - class_group_id: UUID (FK → ClassGroup)   │
│ - academic_year_id: UUID (FK → AcademicYear)
│ - enrollment_date: Date                    │
│ - enrollment_status: Enum [active,         │
│                           completed,dropped]│
│ - created_at: Timestamp                    │
│ - updated_at: Timestamp                    │
├────────────────────────────────────────────┤
│ + affecterEtudiant(student, group, year)   │
│ + desaffecterEtudiant()                    │
│ + changerGroupe(newGroup)                  │
│ + getStudent(): Student                    │
│ + getClassGroup(): ClassGroup              │
│ + verifierDuplicata(): Boolean              │
│ + updateStatus(status)                     │
└────────────────────────────────────────────┘
         ↓ 1:* (N étudiants → 1 groupe)
┌────────────────────────────────────────────┐
│         <<entity>>                         │
│  ClassGroup (Detailed)                     │
├────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                   │
│ - name: String (ex: L1-INFO-A)              │
│ - level_id: UUID (FK → Level)              │
│ - specialty_id: UUID (FK → Specialty)      │
│ - academic_year_id: UUID (FK → AcademicYear)
│ - capacity: Integer                        │
│ - head_teacher_id: UUID (nullable, FK)     │
│ - current_size: Integer (computed/cached)  │
│ - status: Enum [active, archived]          │
│ - created_at: Timestamp                    │
│ - updated_at: Timestamp                    │
├────────────────────────────────────────────┤
│ + verifierCapaciteGroupe(): Boolean         │
│ + retournerCapaciteGroupe(): Integer        │
│ + verifierCapaciteDisponible(): Integer     │
│ + isFullCapacity(): Boolean                 │
│ + hasAvailableSpace(): Boolean              │
│ + getCurrentSize(): Integer                 │
│ + getEnrolledStudents(): Array<Student>     │
│ + addStudent(student)                       │
│ + removeStudent(student)                    │
│ + hasStudent(student): Boolean              │
│ + affecterEtudiant(idEtudiant)              │
│ + desaffecterEtudiant(idEtudiant)           │
│ + retournerAffectationReussie()             │
│ + retournerCapaciteGroupe()                 │
│ + getLevel(): Level                         │
│ + getSpecialty(): Specialty                 │
│ + getHeadTeacher(): Teacher (nullable)      │
│ + getAcademicYear(): AcademicYear           │
└────────────────────────────────────────────┘
            ↓ 1:* (1 niveau = N groupes)
┌────────────────────────────────────────────┐
│         <<entity>>                         │
│  Level                                     │
├────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                   │
│ - name: String (L1, L2, L3, M1, M2)        │
│ - description: String (nullable)           │
│ - created_at: Timestamp                    │
│ - updated_at: Timestamp                    │
├────────────────────────────────────────────┤
│ + getClassGroups(): Array<ClassGroup>       │
└────────────────────────────────────────────┘

┌────────────────────────────────────────────┐
│         <<entity>>                         │
│  Specialty                                 │
├────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                   │
│ - name: String (Info, GC, Telecom)         │
│ - department_id: UUID (FK → Department)    │
│ - head_teacher_id: UUID (nullable, FK)     │
│ - description: String (nullable)           │
│ - created_at: Timestamp                    │
│ - updated_at: Timestamp                    │
├────────────────────────────────────────────┤
│ + getClassGroups(): Array<ClassGroup>       │
│ + getStudents(): Array<Student>             │
└────────────────────────────────────────────┘

┌────────────────────────────────────────────┐
│         <<boundary>>                       │
│  ListeAffectations                         │
├────────────────────────────────────────────┤
│ - affectations: Array<Enrollment>          │
│ - filtres: Object                          │
├────────────────────────────────────────────┤
│ + afficherListeAffectations()               │
│ + raffraichirListe()                        │
│ + filtrerParGroupe(groupe)                  │
│ + filtrerParNiveaux(niveau)                 │
│ + trierPar(colonne)                         │
│ + paginer(pageNum)                          │
│ + exporterCSV()                             │
└────────────────────────────────────────────┘

┌────────────────────────────────────────────┐
│         <<entity>>                         │
│  AcademicYear                              │
├────────────────────────────────────────────┤
│ - id: UUID (Primary Key)                   │
│ - name: String (2024/2025)                 │
│ - start_date: Date                         │
│ - end_date: Date                           │
│ - is_current: Boolean                      │
│ - status: Enum [planning, active, closed]  │
│ - created_at: Timestamp                    │
│ - updated_at: Timestamp                    │
├────────────────────────────────────────────┤
│ + getCurrent(): AcademicYear                │
│ + getClassGroups(): Array<ClassGroup>       │
└────────────────────────────────────────────┘
```

### Relations (Corrected):
- **Student** 1 ↔ * Enrollment (1 étudiant → N inscriptions = N groupes)
- **Enrollment** * ↔ 1 ClassGroup (N inscriptions → 1 groupe)
- **ClassGroup** * ↔ 1 Level (N groupes → 1 niveau)
- **ClassGroup** * ↔ 1 Specialty (N groupes → 1 spécialité)
- **ClassGroup** * ↔ 1 AcademicYear (N groupes → 1 année académique)
- **AffectationController** → Student + ClassGroup + Enrollment

---

## 📋 RÉSUMÉ DES MULTIPLICITÉS

| Relation | Multiplicité | Explication |
|----------|--------------|-------------|
| User ↔ Student | 1:1 | 1 user = 1 student (student role) |
| Student ↔ DossierEtudiant | 1:* | 1 étudiant → N dossiers (N années) |
| Student ↔ Enrollment | 1:* | 1 étudiant → N inscriptions |
| Enrollment ↔ ClassGroup | *:1 | N inscriptions → 1 groupe |
| Enrollment ↔ AcademicYear | *:1 | N inscriptions → 1 année |
| ClassGroup ↔ Level | *:1 | N groupes → 1 niveau |
| ClassGroup ↔ Specialty | *:1 | N groupes → 1 spécialité |
| User ↔ PersonalAccessToken | 1:* | 1 user → N tokens (Sanctum) |
| User ↔ Session | 1:* | 1 user → N sessions |

---

## 🔑 CLASSES MANQUANTES IMPORTANTES

Ces classes doivent être ajoutées à vos diagrammes:

1. **Enrollment** (Association table) - CLÉS
2. **PersonalAccessToken** (Sanctum auth tokens)
3. **Session** (Database sessions)
4. **DossierEtudiant** (Academic record per year)
5. **Abstract Dashboard** (base class for all dashboards)

---

## ✅ CORRECTION CHECKLIST

- [x] User.role ENUM ajouté
- [x] User.email_verified_at ajouté (email verification)
- [x] User.two_factor_secret/enabled ajouté (2FA)
- [x] Student attributs unifiés (first_name, last_name, cin, phone, birth_date, gender, nationality, status)
- [x] DossierEtudiant + Enrollment séparés (1 record = 1 année, 1 enrollment = 1 groupe)
- [x] Enrollment comme clé (junction table entre Student ↔ ClassGroup)
- [x] ClassGroup.capacity + current_size + head_teacher_id ajoutés
- [x] Multiplicités clarifiées partout
- [x] PersonalAccessToken (Sanctum) ajouté
- [x] Session (Database) ajouté
- [x] Dashboard abstract avec sous-classes
- [x] Méthodes complètes dans Controllers

