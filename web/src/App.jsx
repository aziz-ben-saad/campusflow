import { Routes, Route } from 'react-router-dom'
import LoginPage from './features/auth/LoginPage'
import ForgotPasswordPage from './features/auth/ForgotPasswordPage'
import ResetPasswordPage from './features/auth/ResetPasswordPage'
import VerifyEmailPage from './features/auth/VerifyEmailPage'
import RequireAuth from './features/auth/RequireAuth'
import AppLayout from './layout/AppLayout'
import Home from './features/home/Home'
import DepartmentsPage from './features/departments/DepartmentsPage'
import SpecialtiesPage from './features/specialties/SpecialtiesPage'
import AcademicYearsPage from './features/academic-years/AcademicYearsPage'
import LevelsPage from './features/levels/LevelsPage'
import StudentsPage from './features/students/StudentsPage'
import TeachersPage from './features/teachers/TeachersPage'
import EnrollmentsPage from './features/enrollments/EnrollmentsPage'
import ClassGroupsPage from './features/class-groups/ClassGroupsPage'
import DistributeGroupsPage from './features/class-groups/DistributeGroupsPage'
import MyDossierPage from './features/me/MyDossierPage'
import MyTeacherDossierPage from './features/me/MyTeacherDossierPage'
import MyTeacherStudentsPage from './features/me/MyTeacherStudentsPage'
import TrashPage from './features/admin/TrashPage'
import MySessionsPage from './features/me/MySessionsPage'
import AttendancePage from './features/me/AttendancePage'
import MyAbsencesPage from './features/me/MyAbsencesPage'
import MyEventsPage from './features/me/MyEventsPage'
import MyProfilePage from './features/me/MyProfilePage'
import MyDashboardPage from './features/me/MyDashboardPage'
import MySchedulePage from './features/me/MySchedulePage'
import MyStatsPage from './features/me/MyStatsPage'
import JustificationsReviewPage from './features/justifications/JustificationsReviewPage'
import NewsPage from './features/news/NewsPage'
import EventsPage from './features/events/EventsPage'
import EventDetailsPage from './features/events/EventDetailsPage'
import NotificationsPage from './features/notifications/NotificationsPage'
import AbsenceStatsPage from './features/stats/AbsenceStatsPage'
import SubjectsPage from './features/subjects/SubjectsPage'
import CourseSessionsPage from './features/course-sessions/CourseSessionsPage'
import CourseMaterialsPage from './features/course-materials/CourseMaterialsPage'
import CourseMaterialDetailPage from './features/course-materials/CourseMaterialDetailPage'
import AgentDashboardPage from './features/agent-dashboard/AgentDashboardPage'
import AssignmentsPage from './features/assignments/AssignmentsPage'
import AssignmentDetailPage from './features/assignments/AssignmentDetailPage'
import MyGradesPage from './features/me/MyGradesPage'
import MyBulletinPage from './features/me/MyBulletinPage'
import MyCertificatesPage from './features/me/MyCertificatesPage'
import CertificateRequestsPage from './features/certificate-requests/CertificateRequestsPage'
import AcademicCalendarPage from './features/academic-calendar/AcademicCalendarPage'

function Authed({ children }) {
  return (
    <RequireAuth>
      <AppLayout>{children}</AppLayout>
    </RequireAuth>
  )
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/email/verify" element={<VerifyEmailPage />} />
      <Route path="/" element={<Authed><Home /></Authed>} />
      <Route path="/departments" element={<Authed><DepartmentsPage /></Authed>} />
      <Route path="/specialties" element={<Authed><SpecialtiesPage /></Authed>} />
      <Route path="/academic-years" element={<Authed><AcademicYearsPage /></Authed>} />
      <Route path="/levels" element={<Authed><LevelsPage /></Authed>} />
      <Route path="/students" element={<Authed><StudentsPage /></Authed>} />
      <Route path="/teachers" element={<Authed><TeachersPage /></Authed>} />
      <Route path="/enrollments" element={<Authed><EnrollmentsPage /></Authed>} />
      <Route path="/class-groups" element={<Authed><ClassGroupsPage /></Authed>} />
      <Route path="/class-groups/distribute" element={<Authed><DistributeGroupsPage /></Authed>} />
      <Route path="/subjects" element={<Authed><SubjectsPage /></Authed>} />
      <Route path="/course-sessions" element={<Authed><CourseSessionsPage /></Authed>} />
      <Route path="/course-materials" element={<Authed><CourseMaterialsPage /></Authed>} />
      <Route path="/agent/dashboard" element={<Authed><AgentDashboardPage /></Authed>} />
      <Route path="/assignments" element={<Authed><AssignmentsPage /></Authed>} />
      <Route path="/assignments/:id" element={<Authed><AssignmentDetailPage /></Authed>} />
      <Route path="/me/grades" element={<Authed><MyGradesPage /></Authed>} />
      <Route path="/me/bulletin" element={<Authed><MyBulletinPage /></Authed>} />
      <Route path="/academic-calendar" element={<Authed><AcademicCalendarPage /></Authed>} />
      <Route path="/course-materials/:id" element={<Authed><CourseMaterialDetailPage /></Authed>} />
      <Route path="/me/dossier" element={<Authed><MyDossierPage /></Authed>} />
      <Route path="/me/teacher-dossier" element={<Authed><MyTeacherDossierPage /></Authed>} />
      <Route path="/me/teacher-students" element={<Authed><MyTeacherStudentsPage /></Authed>} />
      <Route path="/admin/trash" element={<Authed><TrashPage /></Authed>} />
      <Route path="/me/sessions" element={<Authed><MySessionsPage /></Authed>} />
      <Route path="/me/sessions/:sessionId/attendance" element={<Authed><AttendancePage /></Authed>} />
      <Route path="/me/absences" element={<Authed><MyAbsencesPage /></Authed>} />
      <Route path="/me/events" element={<Authed><MyEventsPage /></Authed>} />
      <Route path="/me/profile" element={<Authed><MyProfilePage /></Authed>} />
      <Route path="/me" element={<Authed><MyDashboardPage /></Authed>} />
      <Route path="/me/schedule" element={<Authed><MySchedulePage /></Authed>} />
      <Route path="/me/stats" element={<Authed><MyStatsPage /></Authed>} />
      <Route path="/justifications" element={<Authed><JustificationsReviewPage /></Authed>} />
      <Route path="/certificate-requests" element={<Authed><CertificateRequestsPage /></Authed>} />
      <Route path="/me/certificates" element={<Authed><MyCertificatesPage /></Authed>} />
      <Route path="/news" element={<Authed><NewsPage /></Authed>} />
      <Route path="/events" element={<Authed><EventsPage /></Authed>} />
      <Route path="/events/:id" element={<Authed><EventDetailsPage /></Authed>} />
      <Route path="/me/notifications" element={<Authed><NotificationsPage /></Authed>} />
      <Route path="/stats/absences" element={<Authed><AbsenceStatsPage /></Authed>} />
    </Routes>
  )
}

export default App
