import { useEffect, useState } from 'react';
import { Menu } from 'lucide-react';
import SuperAdminSidebar from '@/components/super-admin/SuperAdminSidebar';
import { TenantsView } from '@/components/super-admin/TenantsView';
import {
  BuildChecklistView,
  DatabaseClustersView,
  DatabasesMigrationsView,
  DomainsView,
  EmptyErrorStatesView,
  EventOutboxView,
  ModelPricingView,
  ProvisioningJobsView,
  OnboardingRequestsView,
  OverviewView,
  ProvidersSsoView,
  SignInMfaView,
} from '@/components/super-admin/InfraSignInViews';
import {
  AuditLogView,
  ChallengesOAuthView,
  IdentitiesView,
  InvitationsView,
  PlatformTeamView,
  RolesPermissionsView,
  SessionsMfaView,
  SupportAccessView,
} from '@/components/super-admin/SecurityPeopleViews';
import { ErrorState, Spinner } from '@/components/ui/feedback';
import { useSuperAdminStore } from '@/store/superAdmin';

export default function SuperAdminDashboard() {
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeSection = useSuperAdminStore((s) => s.activeSection);
  const loading = useSuperAdminStore((s) => s.loading);
  const initialized = useSuperAdminStore((s) => s.initialized);
  const error = useSuperAdminStore((s) => s.error);
  const usingFallback = useSuperAdminStore((s) => s.usingFallback);
  const fetchDashboardData = useSuperAdminStore((s) => s.fetchDashboardData);

  useEffect(() => {
    void fetchDashboardData();
  }, [fetchDashboardData]);

  const renderSection = () => {
    switch (activeSection) {
      case 'sign_in_mfa':
        return <SignInMfaView />;
      case 'overview':
        return <OverviewView />;
      case 'onboarding_requests':
        return <OnboardingRequestsView />;
      case 'colleges':
        return <TenantsView />;
      case 'provisioning_jobs':
        return <ProvisioningJobsView />;
      case 'database_clusters':
        return <DatabaseClustersView />;
      case 'databases_migrations':
        return <DatabasesMigrationsView />;
      case 'event_outbox':
        return <EventOutboxView />;
      case 'domains':
        return <DomainsView />;
      case 'providers_sso':
        return <ProvidersSsoView />;
      case 'identities':
        return <IdentitiesView />;
      case 'platform_team':
        return <PlatformTeamView />;
      case 'roles_permissions':
        return <RolesPermissionsView />;
      case 'support_access':
        return <SupportAccessView />;
      case 'sessions_mfa':
        return <SessionsMfaView />;
      case 'invitations':
        return <InvitationsView />;
      case 'challenges_oauth':
        return <ChallengesOAuthView />;
      case 'audit_log':
        return <AuditLogView />;
      case 'model_pricing':
        return <ModelPricingView />;
      case 'empty_error_states':
        return <EmptyErrorStatesView />;
      case 'build_checklist':
        return <BuildChecklistView />;
      default:
        return <TenantsView />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <SuperAdminSidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <div className="text-sm font-semibold text-slate-900">CareerOS Super Admin</div>
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
        </header>

        <main className="flex-1 px-6 py-7 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-6xl">
            {loading && !initialized ? (
              <div className="grid min-h-[50vh] place-items-center">
                <Spinner />
              </div>
            ) : error ? (
              <ErrorState
                error={new Error(error)}
                onRetry={() => void fetchDashboardData(true)}
              />
            ) : (
              <>
                {renderSection()}
                {usingFallback && (
                  <p className="mt-4 text-xs text-slate-400">
                    Sample data. Secret references, hashes, HMACs and connection strings are never
                    shown.
                  </p>
                )}
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
