import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { Spinner } from '@/components/ui/feedback';
import { AdminAudit, AdminColleges, AdminHome, AdminPlans, AdminUsers } from '@/dashboards/admin/AdminPages';
import { AlumniHome, AlumniMentorship, AlumniReferrals } from '@/dashboards/alumni/AlumniPages';
import { AlumniCards } from '@/dashboards/student/StudentNetwork';
import { RecruiterCandidates, RecruiterCompany, RecruiterHome } from '@/dashboards/recruiter/RecruiterPages';
import StudentAI from '@/dashboards/student/StudentAI';
import StudentApplications from '@/dashboards/student/StudentApplications';
import StudentHome from '@/dashboards/student/StudentHome';
import StudentNetwork from '@/dashboards/student/StudentNetwork';
import StudentOpportunities from '@/dashboards/student/StudentOpportunities';
import StudentProfile from '@/dashboards/student/StudentProfile';
import SuperAdminDashboard from '@/dashboards/super-admin/SuperAdminDashboard';
import { TpoAlumni, TpoCompanies, TpoHome, TpoOffCampus, TpoStudents } from '@/dashboards/tpo/TpoPages';
import TpoFlaggedConnections from '@/dashboards/tpo/TpoFlaggedConnections';
import { LoginPage, NotFoundPage, RegisterPage } from '@/pages/AuthPages';
import { ApplicantsPage, OpportunityFormPage, OpportunityListPage } from '@/pages/OpportunityManagement';
import { AnnouncementsPage, CommunityPage, DrivesPage, ResourcesPage, UpdatesPage } from '@/pages/SharedPages';
import { homePath, useAuth, type Role } from '@/store/auth';
import { AdminPermissions, AdminSettings, EventsPage, LinkRedirect, TpoSettings } from '@/pages/ExtraPages';
import { PageHeader } from '@/components/ui/feedback';

function Guard({ role }: { role: Role }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center"><Spinner /></div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={homePath(user.role)} replace />;
  return <Outlet />;
}

function Root() {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid min-h-screen place-items-center"><Spinner /></div>;
  return <Navigate to={user ? homePath(user.role) : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      {/* Commented out for testing */}
      {/* <Route path="/" element={<Root />} /> */}
      <Route path="/" element={<SuperAdminDashboard />} />
      <Route path="/events" element={<LinkRedirect to="events" />} />
      <Route path="/announcements" element={<LinkRedirect to="announcements" />} />
      <Route path="/applications/:id" element={<LinkRedirect to="applicants" />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<Guard role="SUPER_ADMIN" />}>
        <Route path="/super-admin" element={<SuperAdminDashboard />} />
      </Route>
      <Route element={<AppShell />}>
        <Route element={<Guard role="STUDENT" />}>
          <Route path="/student" element={<StudentHome />} />
          <Route path="/student/opportunities" element={<StudentOpportunities />} />
          <Route path="/student/applications" element={<StudentApplications />} />
          <Route path="/student/drives" element={<UpdatesPage />} />
          <Route path="/student/profile" element={<StudentProfile />} />
          <Route path="/student/ai" element={<StudentAI />} />
          <Route path="/student/events" element={<EventsPage />} />
          <Route path="/student/opportunities/:id" element={<LinkRedirect to="opportunities" />} />
          <Route path="/student/referrals" element={<LinkRedirect to="network" />} />
          <Route path="/student/mentorship" element={<LinkRedirect to="network" />} />
          <Route path="/student/learning" element={<ResourcesPage />} />
          <Route path="/student/community" element={<CommunityPage />} />
          <Route path="/student/network" element={<StudentNetwork />} />
        </Route>
        <Route element={<Guard role="TPO" />}>
          <Route path="/tpo" element={<TpoHome />} />
          <Route path="/tpo/students" element={<TpoStudents />} />
          <Route path="/tpo/opportunities" element={<OpportunityListPage />} />
          <Route path="/tpo/opportunities/new" element={<OpportunityFormPage />} />
          <Route path="/tpo/opportunities/:id/applicants" element={<ApplicantsPage />} />
          <Route path="/tpo/off-campus" element={<TpoOffCampus />} />
          <Route path="/tpo/drives" element={<DrivesPage manage />} />
          <Route path="/tpo/announcements" element={<AnnouncementsPage manage />} />
          <Route path="/tpo/companies" element={<TpoCompanies />} />
          <Route path="/tpo/alumni" element={<TpoAlumni />} />
          <Route path="/tpo/events" element={<EventsPage />} />
          <Route path="/tpo/settings" element={<TpoSettings />} />
          <Route path="/tpo/opportunities/:id" element={<LinkRedirect to="opportunities" />} />
          <Route path="/tpo/resources" element={<ResourcesPage manage />} />
          <Route path="/tpo/community" element={<CommunityPage />} />
          <Route path="/tpo/flagged-connections" element={<TpoFlaggedConnections />} />
        </Route>
        <Route element={<Guard role="RECRUITER" />}>
          <Route path="/recruiter" element={<RecruiterHome />} />
          <Route path="/recruiter/opportunities" element={<OpportunityListPage />} />
          <Route path="/recruiter/opportunities/new" element={<OpportunityFormPage />} />
          <Route path="/recruiter/opportunities/:id/applicants" element={<ApplicantsPage />} />
          <Route path="/recruiter/candidates" element={<RecruiterCandidates />} />
          <Route path="/recruiter/company" element={<RecruiterCompany />} />
        </Route>
        <Route element={<Guard role="ALUMNI" />}>
          <Route path="/alumni" element={<AlumniHome />} />
          <Route path="/alumni/mentorship" element={<AlumniMentorship />} />
          <Route path="/alumni/referrals" element={<AlumniReferrals />} />
          <Route path="/alumni/directory" element={<><PageHeader title="Alumni network" description="Verified alumni from your college." /><AlumniCards /></>} />
          <Route path="/alumni/events" element={<EventsPage />} />
          <Route path="/alumni/updates" element={<AnnouncementsPage />} />
          <Route path="/alumni/community" element={<CommunityPage />} />
        </Route>
        <Route element={<Guard role="SUPER_ADMIN" />}>
          <Route path="/admin" element={<AdminHome />} />
          <Route path="/admin/colleges" element={<AdminColleges />} />
          <Route path="/admin/users" element={<AdminUsers />} />
          <Route path="/admin/plans" element={<AdminPlans />} />
          <Route path="/admin/announcements" element={<AnnouncementsPage manage platform />} />
          <Route path="/admin/moderation" element={<CommunityPage />} />
          <Route path="/admin/permissions" element={<AdminPermissions />} />
          <Route path="/admin/settings" element={<AdminSettings />} />
          <Route path="/admin/audit" element={<AdminAudit />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
