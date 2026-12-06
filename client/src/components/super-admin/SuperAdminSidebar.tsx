import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SuperAdminSection } from '@/data/superAdminFallback';
import { useSuperAdminStore } from '@/store/superAdmin';

const SIDEBAR_GROUPS: {
  group: string;
  items: { id: SuperAdminSection; label: string }[];
}[] = [
  {
    group: 'Access',
    items: [{ id: 'sign_in_mfa', label: 'Sign in & MFA' }],
  },
  {
    group: 'Operate',
    items: [{ id: 'overview', label: 'Overview' }],
  },
  {
    group: 'Tenants',
    items: [
      { id: 'onboarding_requests', label: 'Onboarding requests' },
      { id: 'colleges', label: 'Colleges' },
    ],
  },
  {
    group: 'Infrastructure',
    items: [
      { id: 'provisioning_jobs', label: 'Provisioning jobs' },
      { id: 'database_clusters', label: 'Database clusters' },
      { id: 'databases_migrations', label: 'Databases & migrations' },
      { id: 'event_outbox', label: 'Event outbox' },
    ],
  },
  {
    group: 'Sign-in',
    items: [
      { id: 'domains', label: 'Domains' },
      { id: 'providers_sso', label: 'Providers & SSO' },
    ],
  },
  {
    group: 'People',
    items: [
      { id: 'identities', label: 'Identities' },
      { id: 'platform_team', label: 'Platform team' },
      { id: 'roles_permissions', label: 'Roles & permissions' },
    ],
  },
  {
    group: 'Security',
    items: [
      { id: 'support_access', label: 'Support access' },
      { id: 'sessions_mfa', label: 'Sessions & MFA' },
      { id: 'invitations', label: 'Invitations' },
      { id: 'challenges_oauth', label: 'Challenges & OAuth' },
      { id: 'audit_log', label: 'Audit log' },
    ],
  },
  {
    group: 'AI',
    items: [{ id: 'model_pricing', label: 'Model pricing' }],
  },
  {
    group: 'Blueprint',
    items: [
      { id: 'empty_error_states', label: 'Empty & error states' },
      { id: 'build_checklist', label: 'Build checklist' },
    ],
  },
];

interface SuperAdminSidebarProps {
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export default function SuperAdminSidebar({
  mobileOpen = false,
  onCloseMobile,
}: SuperAdminSidebarProps) {
  const activeSection = useSuperAdminStore((s) => s.activeSection);
  const setActiveSection = useSuperAdminStore((s) => s.setActiveSection);

  const handleSelect = (id: SuperAdminSection) => {
    setActiveSection(id);
    onCloseMobile?.();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-xs lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-60 shrink-0 flex-col bg-[#111827] text-slate-300 transition-transform duration-200 lg:static lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex items-start justify-between px-5 pt-5 pb-4">
          <div className="leading-snug">
            <div className="text-[15px] font-semibold tracking-tight text-white">
              CareerOS Super
            </div>
            <div className="text-[15px] font-semibold tracking-tight text-white">Admin</div>
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
              aria-label="Close sidebar"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav
          className="flex-1 space-y-4 overflow-y-auto px-3 pb-6"
          aria-label="Super Admin navigation"
        >
          {SIDEBAR_GROUPS.map((grp) => (
            <div key={grp.group}>
              <div className="px-3 pb-1 text-[11px] font-medium text-slate-500">
                {grp.group}
              </div>
              <div className="space-y-0.5">
                {grp.items.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item.id)}
                      className={cn(
                        'flex w-full items-center rounded-lg px-3 py-1.5 text-left text-[13px] transition-colors',
                        active
                          ? 'bg-[#263554] font-medium text-white'
                          : 'font-normal text-slate-300 hover:bg-white/5 hover:text-white',
                      )}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
