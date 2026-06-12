<?php

use App\Http\Controllers\Api\AcademicCalendarEventController;
use App\Http\Controllers\Api\AcademicYearController;
use App\Http\Controllers\Api\AgentDashboardController;
use App\Http\Controllers\Api\AssignmentController;
use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\AuditLogController;
use App\Http\Controllers\Api\CertificateRequestController;
use App\Http\Controllers\Api\ChatController;
use App\Http\Controllers\Api\CourseMaterialController;
use App\Http\Controllers\Api\CourseMaterialCommentController;
use App\Http\Controllers\Api\Auth\LoginController;
use App\Http\Controllers\Api\Auth\EmailVerificationController;
use App\Http\Controllers\Api\Auth\LogoutController;
use App\Http\Controllers\Api\Auth\MeController;
use App\Http\Controllers\Api\Auth\PasswordResetController;
use App\Http\Controllers\Api\ClassGroupController;
use App\Http\Controllers\Api\CourseSessionController;
use App\Http\Controllers\Api\ExamPaperController;
use App\Http\Controllers\Api\DepartmentController;
use App\Http\Controllers\Api\DistributeClassGroupsController;
use App\Http\Controllers\Api\EnrollmentController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\JustificationController;
use App\Http\Controllers\Api\LevelController;
use App\Http\Controllers\Api\NewsController;
use App\Http\Controllers\Api\Me\AvatarController;
use App\Http\Controllers\Api\Me\MyAbsencesController;
use App\Http\Controllers\Api\Me\MyBulletinController;
use App\Http\Controllers\Api\Me\MyCertificateRequestController;
use App\Http\Controllers\Api\Me\MyCourseMaterialsController;
use App\Http\Controllers\Api\Me\MyDashboardController;
use App\Http\Controllers\Api\Me\MyEnrollmentsController;
use App\Http\Controllers\Api\Me\MyEventRegistrationController;
use App\Http\Controllers\Api\Me\MyGradesController;
use App\Http\Controllers\Api\Me\MyJustificationController;
use App\Http\Controllers\Api\Me\MyNotificationsController;
use App\Http\Controllers\Api\Me\MyProfileController;
use App\Http\Controllers\Api\Me\MyScheduleController;
use App\Http\Controllers\Api\Me\MySessionsController;
use App\Http\Controllers\Api\Me\MyStatsController;
use App\Http\Controllers\Api\Me\MyStudentController;
use App\Http\Controllers\Api\Me\MyTeacherController;
use App\Http\Controllers\Api\Me\MyTeacherStudentsController;
use App\Http\Controllers\Api\Me\TwoFactorController;
use App\Http\Controllers\Api\SettingController;
use App\Http\Controllers\Api\Stats\AbsenceStatsController;
use App\Http\Controllers\Api\SpecialtyController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\StudentExportController;
use App\Http\Controllers\Api\StudentImportController;
use App\Http\Controllers\Api\SubjectController;
use App\Http\Controllers\Api\TeacherController;
use Illuminate\Support\Facades\Route;

Route::post('/login', LoginController::class)->name('login');

// Public password-reset (forgot + reset). Throttled to slow brute-force.
Route::post('/forgot-password', [PasswordResetController::class, 'forgot'])
    ->middleware('throttle:6,1')
    ->name('password.forgot');
Route::post('/reset-password', [PasswordResetController::class, 'reset'])
    ->middleware('throttle:6,1')
    ->name('password.reset');

// Email verification (signed URL — public; the signature itself is the credential).
Route::post('/email/verify/{id}/{hash}', [EmailVerificationController::class, 'verify'])
    ->middleware(['throttle:6,1'])
    ->name('verification.verify');

Route::middleware('auth:sanctum')->group(function () {
    Route::post('/logout', LogoutController::class)->name('logout');
    Route::get('/me', MeController::class)->name('me');

    // Resend the verification email to the authed user (throttled).
    Route::post('/email/resend', [EmailVerificationController::class, 'resend'])
        ->middleware('throttle:6,1')
        ->name('verification.send');

    // Student dashboard — aggregate of next session / KPIs / news / notifications (404 if no student).
    Route::get('/me/dashboard', MyDashboardController::class)->name('me.dashboard');

    // Student schedule (sessions of my class groups in a date range — distinct from /me/sessions teacher-scoped).
    Route::get('/me/schedule', MyScheduleController::class)->name('me.schedule');

    // Personal absence stats (scoped to authed student, no cross-student access).
    Route::get('/me/stats/absences', [MyStatsController::class, 'absences'])->name('me.stats.absences');

    // Self-service for the authed student (404 if no student record linked).
    Route::get('/me/student', MyStudentController::class)->name('me.student');
    Route::get('/me/enrollments', MyEnrollmentsController::class)->name('me.enrollments');

    // Self-service for the authed teacher (scoped by teacher_id = auth->id; non-teachers get an empty list).
    Route::get('/me/sessions', MySessionsController::class)->name('me.sessions');

    // Self-service teacher dossier (404 if not a teacher).
    Route::get('/me/teacher', MyTeacherController::class)->name('me.teacher');
    Route::get('/me/teacher-students', MyTeacherStudentsController::class)->name('me.teacher-students');

    // Self-service course materials for students (scoped by their enrollments).
    Route::get('/me/course-materials', MyCourseMaterialsController::class)->name('me.course-materials');

    // Self-service grades for students (only published assignments).
    Route::get('/me/grades', MyGradesController::class)->name('me.grades');

    // Bulletin (relevé de notes consolidé) — student self-service.
    Route::get('/me/bulletin', MyBulletinController::class)->name('me.bulletin');

    // 2FA — TOTP setup/confirm/disable.
    Route::get('/me/2fa', [TwoFactorController::class, 'status'])->name('me.2fa.status');
    Route::post('/me/2fa/setup', [TwoFactorController::class, 'setup'])->name('me.2fa.setup');
    Route::post('/me/2fa/confirm', [TwoFactorController::class, 'confirm'])->name('me.2fa.confirm');
    Route::post('/me/2fa/disable', [TwoFactorController::class, 'disable'])->name('me.2fa.disable');

    // Avatar — upload / delete on the authed user.
    Route::post('/me/avatar', [AvatarController::class, 'upload'])->name('me.avatar.upload');
    Route::delete('/me/avatar', [AvatarController::class, 'delete'])->name('me.avatar.delete');
    // Public-ish (auth-only) view: stream any user's avatar by id.
    Route::get('/users/{user}/avatar', [AvatarController::class, 'show'])->name('users.avatar');

    // Self-service absences + justification upload (404 if no student record).
    Route::get('/me/absences', MyAbsencesController::class)->name('me.absences');
    Route::post('/me/absences/{absence}/justification', [MyJustificationController::class, 'store'])
        ->name('me.justifications.store');
    // Student can delete their OWN justification only if it has been rejected (enables re-upload flow).
    Route::delete('/me/justifications/{justification}', [MyJustificationController::class, 'destroy'])
        ->name('me.justifications.destroy');

    // Justification file download — auth in controller (owning student OR staff).
    Route::get('/justifications/{justification}/file', [JustificationController::class, 'downloadFile'])
        ->name('justifications.file');

    // Academic structure — read open to any authed user; mutations admin-only.
    Route::get('/departments', [DepartmentController::class, 'index'])->name('departments.index');
    Route::get('/departments/{department}', [DepartmentController::class, 'show'])->name('departments.show');
    Route::get('/specialties', [SpecialtyController::class, 'index'])->name('specialties.index');
    Route::get('/specialties/{specialty}', [SpecialtyController::class, 'show'])->name('specialties.show');
    Route::get('/academic-years', [AcademicYearController::class, 'index'])->name('academic-years.index');
    Route::get('/academic-years/{academic_year}', [AcademicYearController::class, 'show'])->name('academic-years.show');

    // Academic calendar events — read open to all authed users (used by /me/dashboard).
    Route::get('/academic-calendar-events', [AcademicCalendarEventController::class, 'index'])
        ->name('academic-calendar-events.index');
    Route::get('/academic-calendar-events/{academic_calendar_event}', [AcademicCalendarEventController::class, 'show'])
        ->name('academic-calendar-events.show');
    Route::get('/levels', [LevelController::class, 'index'])->name('levels.index');
    Route::get('/levels/{level}', [LevelController::class, 'show'])->name('levels.show');
    Route::get('/class-groups', [ClassGroupController::class, 'index'])->name('class-groups.index');
    Route::get('/class-groups/{class_group}', [ClassGroupController::class, 'show'])->name('class-groups.show');
    Route::get('/subjects', [SubjectController::class, 'index'])->name('subjects.index');
    Route::get('/subjects/{subject}', [SubjectController::class, 'show'])->name('subjects.show');

    // Course sessions — read open to any authed user (filters scope the data).
    Route::get('/course-sessions', [CourseSessionController::class, 'index'])->name('course-sessions.index');
    Route::get('/course-sessions/{course_session}', [CourseSessionController::class, 'show'])->name('course-sessions.show');

    // News feed — read open to all authed users (drafts/scheduled hidden for non-staff in controller).
    Route::get('/news', [NewsController::class, 'index'])->name('news.index');
    Route::get('/news/{news}', [NewsController::class, 'show'])->name('news.show');

    // Events — read open (drafts/cancelled hidden for non-staff in controller).
    Route::get('/events', [EventController::class, 'index'])->name('events.index');
    Route::get('/events/{event}', [EventController::class, 'show'])->name('events.show');

    // Self-service certificate requests (Attestation de présence, etc.) — student lists / submits.
    Route::get('/me/certificate-requests', [MyCertificateRequestController::class, 'index'])
        ->name('me.certificate-requests.index');
    Route::post('/me/certificate-requests', [MyCertificateRequestController::class, 'store'])
        ->name('me.certificate-requests.store');

    // Self-service event registration (404 if no student record).
    Route::get('/me/event-registrations', [MyEventRegistrationController::class, 'index'])
        ->name('me.event-registrations.index');
    Route::post('/me/events/{event}/register', [MyEventRegistrationController::class, 'store'])
        ->name('me.events.register');
    Route::delete('/me/events/{event}/register', [MyEventRegistrationController::class, 'destroy'])
        ->name('me.events.unregister');

    // Self-service profile (any authed user can update their own name/email/password).
    Route::match(['put', 'patch'], '/me/profile', [MyProfileController::class, 'update'])->name('me.profile.update');

    // Self-service notifications (any authed user).
    Route::get('/me/notifications', [MyNotificationsController::class, 'index'])->name('me.notifications.index');
    Route::get('/me/notifications/unread-count', [MyNotificationsController::class, 'unreadCount'])->name('me.notifications.unread-count');
    Route::post('/me/notifications/read-all', [MyNotificationsController::class, 'markAllAsRead'])->name('me.notifications.read-all');
    Route::patch('/me/notifications/{id}/read', [MyNotificationsController::class, 'markAsRead'])->name('me.notifications.read');
    Route::delete('/me/notifications/{id}', [MyNotificationsController::class, 'destroy'])->name('me.notifications.destroy');

    // Student chat assistant — proxies to Groq with a CampusFlow system prompt.
    // Throttled per-user to keep free-tier quotas safe.
    Route::middleware(['role:student', 'throttle:20,1'])
        ->post('/chat', ChatController::class)
        ->name('chat');

    // Attendance (pointage) — admin/agent always, teacher only on own sessions (relational check in controller/FormRequest).
    Route::middleware('role:admin|agent|teacher')->group(function () {
        Route::get('/course-sessions/{course_session}/attendance', [AttendanceController::class, 'show'])
            ->name('attendance.show');
        Route::post('/course-sessions/{course_session}/attendance', [AttendanceController::class, 'bulkUpsert'])
            ->name('attendance.bulk');

        // Read assignments — open to all staff. Mutations are scoped per role below.
        Route::get('/assignments', [AssignmentController::class, 'index'])->name('assignments.index');

        // Course materials (supports de cours): teachers publish PDFs/etc to their students.
        Route::get('/course-materials', [CourseMaterialController::class, 'index'])->name('course-materials.index');
        Route::post('/course-materials', [CourseMaterialController::class, 'store'])->name('course-materials.store');
        Route::delete('/course-materials/{course_material}', [CourseMaterialController::class, 'destroy'])
            ->name('course-materials.destroy');
    });

    // Exam-paper workflow — teacher uploads PDF, admin prints + flags. The download
    // is open to admin OR the uploading teacher (auth in controller). The "mark
    // printed" action is admin-only (route middleware below).
    Route::middleware('role:admin|teacher')->group(function () {
        Route::post('/assignments/{assignment}/exam-paper', [ExamPaperController::class, 'upload'])
            ->name('assignments.exam-paper.upload');
        Route::get('/assignments/{assignment}/exam-paper/file', [ExamPaperController::class, 'download'])
            ->name('assignments.exam-paper.download');
        Route::delete('/assignments/{assignment}/exam-paper', [ExamPaperController::class, 'destroy'])
            ->name('assignments.exam-paper.destroy');
    });
    Route::middleware('role:admin')->group(function () {
        Route::post('/assignments/{assignment}/exam-paper/printed', [ExamPaperController::class, 'markPrinted'])
            ->name('assignments.exam-paper.printed');
    });

    // Devoirs — teacher → agent → students workflow.
    // Authoring (create / update / delete / grade / submit) is admin OR teacher.
    // Teachers may operate ONLY on their own draft devoirs (status + ownership
    // checks live in AssignmentController). The agent does not author — only publishes.
    Route::middleware('role:admin|teacher')->group(function () {
        Route::post('/assignments', [AssignmentController::class, 'store'])->name('assignments.store');
        Route::match(['put', 'patch'], '/assignments/{assignment}', [AssignmentController::class, 'update'])
            ->name('assignments.update');
        Route::delete('/assignments/{assignment}', [AssignmentController::class, 'destroy'])
            ->name('assignments.destroy');
        Route::post('/assignments/{assignment}/grades', [AssignmentController::class, 'bulkGrade'])
            ->name('assignments.grades.bulk');
        Route::post('/assignments/{assignment}/submit', [AssignmentController::class, 'submit'])
            ->name('assignments.submit');
    });

    // Publication + rejection of devoirs — admin OR agent. Publish triggers the
    // fan-out to students (AssignmentPublishedNotification + per-student
    // GradeReceivedNotification). Reject sends it back to the teacher as draft
    // with an optional note (AssignmentRejectedNotification).
    Route::middleware('role:admin|agent')->group(function () {
        Route::post('/assignments/{assignment}/publish', [AssignmentController::class, 'publish'])
            ->name('assignments.publish');
        Route::post('/assignments/{assignment}/reject', [AssignmentController::class, 'reject'])
            ->name('assignments.reject');
    });

    // Assignment show — open to admin/agent/teacher (own) + enrolled students if published (auth in controller).
    Route::get('/assignments/{assignment}', [AssignmentController::class, 'show'])->name('assignments.show');

    // Course material show + per-document download — auth in controller
    // (uploader, admin/agent, or enrolled student).
    Route::get('/course-materials/{course_material}', [CourseMaterialController::class, 'show'])
        ->name('course-materials.show');

    // Forum (comments) on a course material — auth in controller
    // (uploader, admin/agent, or enrolled student).
    Route::get('/course-materials/{course_material}/comments', [CourseMaterialCommentController::class, 'index'])
        ->name('course-materials.comments.index');
    Route::post('/course-materials/{course_material}/comments', [CourseMaterialCommentController::class, 'store'])
        ->name('course-materials.comments.store');
    Route::delete('/course-materials/{course_material}/comments/{comment}', [CourseMaterialCommentController::class, 'destroy'])
        ->name('course-materials.comments.destroy');

    Route::get('/course-materials/{course_material}/documents/{document}/file', [CourseMaterialController::class, 'downloadDocument'])
        ->name('course-materials.documents.file');

    // Stats dashboards — admin OR agent. Cached server-side ≥5 min per CLAUDE.md.
    Route::middleware('role:admin|agent')->group(function () {
        Route::get('/stats/absences', AbsenceStatsController::class)->name('stats.absences');
        Route::get('/dashboards/agent', AgentDashboardController::class)->name('dashboards.agent');
    });

    // Certificate-request inbox — admin OR agent (scolarité turf).
    Route::middleware('role:admin|agent')->group(function () {
        Route::get('/certificate-requests', [CertificateRequestController::class, 'index'])
            ->name('certificate-requests.index');
        Route::get('/certificate-requests/{certificateRequest}', [CertificateRequestController::class, 'show'])
            ->name('certificate-requests.show');
        Route::patch('/certificate-requests/{certificateRequest}/process', [CertificateRequestController::class, 'process'])
            ->name('certificate-requests.process');
    });

    // Justifications review — admin OR agent.
    Route::middleware('role:admin|agent')->group(function () {
        Route::get('/justifications', [JustificationController::class, 'index'])->name('justifications.index');
        Route::get('/justifications/{justification}', [JustificationController::class, 'show'])->name('justifications.show');
        Route::patch('/justifications/{justification}/validate', [JustificationController::class, 'validateJustification'])
            ->name('justifications.validate');
        Route::post('/justifications/bulk-validate', [JustificationController::class, 'bulkValidate'])
            ->name('justifications.bulk-validate');
    });

    // Student records — admin OR agent (scolarité turf, not browseable by students).
    Route::middleware('role:admin|agent')->group(function () {
        // Students enrolled in a class group — admin/agent only (scolarité view).
        Route::get('/class-groups/{class_group}/students', [ClassGroupController::class, 'students'])
            ->name('class-groups.students');
        Route::get('/class-groups/{class_group}/students/export.csv', [ClassGroupController::class, 'exportStudentsCsv'])
            ->name('class-groups.students.export');

        // Class group monitoring dashboard (admin/agent only).
        Route::get('/class-groups/{class_group}/dashboard', [ClassGroupController::class, 'dashboard'])
            ->name('class-groups.dashboard');

        Route::get('/students', [StudentController::class, 'index'])->name('students.index');
        Route::get('/students/export', StudentExportController::class)->name('students.export');
        Route::post('/students/import', StudentImportController::class)->name('students.import');
        Route::get('/students/{student}', [StudentController::class, 'show'])->name('students.show');
        Route::post('/students', [StudentController::class, 'store'])->name('students.store');
        Route::match(['put', 'patch'], '/students/{student}', [StudentController::class, 'update'])->name('students.update');
        Route::delete('/students/{student}', [StudentController::class, 'destroy'])->name('students.destroy');

        Route::get('/enrollments', [EnrollmentController::class, 'index'])->name('enrollments.index');
        Route::get('/enrollments/{enrollment}', [EnrollmentController::class, 'show'])->name('enrollments.show');
        Route::post('/enrollments', [EnrollmentController::class, 'store'])->name('enrollments.store');
        Route::match(['put', 'patch'], '/enrollments/{enrollment}', [EnrollmentController::class, 'update'])->name('enrollments.update');
        Route::delete('/enrollments/{enrollment}', [EnrollmentController::class, 'destroy'])->name('enrollments.destroy');

        // News editorial — admin/agent only.
        Route::post('/news', [NewsController::class, 'store'])->name('news.store');
        Route::match(['put', 'patch'], '/news/{news}', [NewsController::class, 'update'])->name('news.update');
        Route::delete('/news/{news}', [NewsController::class, 'destroy'])->name('news.destroy');

        // Events editorial + cancellation (cancellation notifies registered students).
        Route::post('/events', [EventController::class, 'store'])->name('events.store');
        Route::match(['put', 'patch'], '/events/{event}', [EventController::class, 'update'])->name('events.update');
        Route::delete('/events/{event}', [EventController::class, 'destroy'])->name('events.destroy');
        Route::post('/events/{event}/cancel', [EventController::class, 'cancel'])->name('events.cancel');

        // Academic calendar events — admin/agent CRUD (publication of holidays, exam weeks…).
        Route::post('/academic-calendar-events', [AcademicCalendarEventController::class, 'store'])
            ->name('academic-calendar-events.store');
        Route::match(['put', 'patch'], '/academic-calendar-events/{academic_calendar_event}', [AcademicCalendarEventController::class, 'update'])
            ->name('academic-calendar-events.update');
        Route::delete('/academic-calendar-events/{academic_calendar_event}', [AcademicCalendarEventController::class, 'destroy'])
            ->name('academic-calendar-events.destroy');
    });

    // Admin-only mutations on academic structure + course planning.
    Route::middleware('role:admin')->group(function () {
        // Course-session mutations + bulk weekly duplication — see decisions.md
        // "Course-session mutations are admin-only" (revokes prior admin|agent + teacher self-schedule).
        Route::post('/course-sessions/duplicate-week', [CourseSessionController::class, 'duplicateWeek'])
            ->name('course-sessions.duplicate-week');
        Route::post('/course-sessions', [CourseSessionController::class, 'store'])->name('course-sessions.store');
        Route::match(['put', 'patch'], '/course-sessions/{course_session}', [CourseSessionController::class, 'update'])->name('course-sessions.update');
        Route::delete('/course-sessions/{course_session}', [CourseSessionController::class, 'destroy'])->name('course-sessions.destroy');
        Route::get('/course-sessions/{course_session}/audit-logs', [CourseSessionController::class, 'auditLogs'])
            ->name('course-sessions.audit-logs');

        // News + Events soft-delete restore (admin only).
        Route::post('/news/{id}/restore', [NewsController::class, 'restore'])->name('news.restore');
        Route::post('/events/{id}/restore', [EventController::class, 'restore'])->name('events.restore');

        Route::post('/departments', [DepartmentController::class, 'store'])->name('departments.store');
        Route::match(['put', 'patch'], '/departments/{department}', [DepartmentController::class, 'update'])->name('departments.update');
        Route::delete('/departments/{department}', [DepartmentController::class, 'destroy'])->name('departments.destroy');

        Route::post('/specialties', [SpecialtyController::class, 'store'])->name('specialties.store');
        Route::match(['put', 'patch'], '/specialties/{specialty}', [SpecialtyController::class, 'update'])->name('specialties.update');
        Route::delete('/specialties/{specialty}', [SpecialtyController::class, 'destroy'])->name('specialties.destroy');
        Route::put('/specialties/{specialty}/head-teacher', [SpecialtyController::class, 'setHeadTeacher'])
            ->name('specialties.head-teacher.set');

        Route::post('/academic-years', [AcademicYearController::class, 'store'])->name('academic-years.store');
        Route::match(['put', 'patch'], '/academic-years/{academic_year}', [AcademicYearController::class, 'update'])->name('academic-years.update');
        Route::delete('/academic-years/{academic_year}', [AcademicYearController::class, 'destroy'])->name('academic-years.destroy');

        Route::post('/levels', [LevelController::class, 'store'])->name('levels.store');
        Route::match(['put', 'patch'], '/levels/{level}', [LevelController::class, 'update'])->name('levels.update');
        Route::delete('/levels/{level}', [LevelController::class, 'destroy'])->name('levels.destroy');

        Route::post('/subjects', [SubjectController::class, 'store'])->name('subjects.store');
        Route::match(['put', 'patch'], '/subjects/{subject}', [SubjectController::class, 'update'])->name('subjects.update');
        Route::delete('/subjects/{subject}', [SubjectController::class, 'destroy'])->name('subjects.destroy');
        Route::put('/subjects/{subject}/teachers', [SubjectController::class, 'syncTeachers'])
            ->name('subjects.teachers.sync');

        Route::post('/class-groups/distribute', DistributeClassGroupsController::class)
            ->name('class-groups.distribute');
        Route::post('/class-groups', [ClassGroupController::class, 'store'])->name('class-groups.store');
        Route::match(['put', 'patch'], '/class-groups/{class_group}', [ClassGroupController::class, 'update'])->name('class-groups.update');
        Route::delete('/class-groups/{class_group}', [ClassGroupController::class, 'destroy'])->name('class-groups.destroy');
        Route::put('/class-groups/{class_group}/head-teacher', [ClassGroupController::class, 'setHeadTeacher'])
            ->name('class-groups.head-teacher.set');
        Route::put('/class-groups/{class_group}/subjects', [ClassGroupController::class, 'syncSubjects'])
            ->name('class-groups.subjects.sync');

        Route::get('/teachers', [TeacherController::class, 'index'])->name('teachers.index');
        Route::get('/teachers/{teacher}', [TeacherController::class, 'show'])->name('teachers.show');
        Route::post('/teachers', [TeacherController::class, 'store'])->name('teachers.store');
        Route::match(['put', 'patch'], '/teachers/{teacher}', [TeacherController::class, 'update'])->name('teachers.update');
        Route::delete('/teachers/{teacher}', [TeacherController::class, 'destroy'])->name('teachers.destroy');

        Route::get('/audit-logs', [AuditLogController::class, 'index'])->name('audit-logs.index');

        Route::get('/settings', [SettingController::class, 'index'])->name('settings.index');
        Route::get('/settings/{setting}', [SettingController::class, 'show'])->name('settings.show');
        Route::post('/settings', [SettingController::class, 'store'])->name('settings.store');
        Route::match(['put', 'patch'], '/settings/{setting}', [SettingController::class, 'update'])->name('settings.update');
        Route::delete('/settings/{setting}', [SettingController::class, 'destroy'])->name('settings.destroy');
    });
});
