import { create } from 'zustand';
import { api, ApiError } from '@/lib/api';
import { isLocalEnv } from '@/lib/env';
import {
  SUPER_ADMIN_FALLBACK_DATA,
  type ClusterRecord,
  type CollegeDomainRecord,
  type GlobalIdentityRecord,
  type InvitationRecord,
  type OnboardingJobRecord,
  type PlatformTeamMember,
  type SuperAdminPayload,
  type SuperAdminSection,
  type SupportAccessRecord,
  type TenantRecord,
  type TenantStatus,
} from '@/data/superAdminFallback';

interface SuperAdminState extends SuperAdminPayload {
  activeSection: SuperAdminSection;
  loading: boolean;
  initialized: boolean;
  error: string | null;
  usingFallback: boolean;

  setActiveSection: (section: SuperAdminSection) => void;
  fetchDashboardData: (force?: boolean) => Promise<void>;

  // Colleges & Onboarding
  onboardTenant: (input: { name: string; code: string; domain: string; cluster: string }) => Promise<void>;
  updateTenantStatus: (id: string, status: TenantStatus) => void;
  runTenantMigration: (id: string) => void;
  reviewOnboardingRequest: (id: string, decision: 'approved' | 'rejected') => void;

  // Infrastructure
  retryJob: (id: string) => void;
  addCluster: (input: { name: string; region: string; maxTenants: number; pgVersion: string }) => void;
  replayOutboxEvent: (id?: string) => void;

  // Sign-in & Domains
  addDomain: (input: { domain: string; college: string; type: 'primary' | 'workspace' }) => void;
  recheckDomainVerification: (id?: string) => void;
  revokeDomain: (id: string) => void;
  toggleSsoEnforced: (id: string) => void;

  // People & Security
  toggleIdentityStatus: (id: string) => void;
  invitePlatformMember: (input: { name: string; email: string; role: string }) => void;
  approveSupportGrant: (id: string) => void;
  revokeSupportGrant: (id: string) => void;
  grantSupportAccess: (input: {
    tenantName: string;
    requestedBy: string;
    reason: string;
    scope: 'read_only' | 'full_admin';
  }) => void;
  revokeSession: (id: string) => void;
  sendInvitation: (input: { college: string; type: 'college admin' | 'member' }) => void;
  resendInvitation: (id: string) => void;
  revokeInvitation: (id: string) => void;
  toggleOperatorMfa: () => void;

  // AI
  toggleAiModel: (id: string) => void;
}

const EMPTY_PAYLOAD: SuperAdminPayload = {
  operatorMfa: {
    email: '',
    role: '',
    mfaEnrolled: false,
    method: 'TOTP',
    recoveryCodesRemaining: 0,
    lastVerified: '—',
  },
  tenants: [],
  onboardingRequests: [],
  clusters: [],
  jobs: [],
  outboxEvents: [],
  collegeDomains: [],
  ssoProviders: [],
  identities: [],
  platformTeam: [],
  rolesPermissions: [],
  supportGrants: [],
  sessions: [],
  invitations: [],
  authChallenges: [],
  oauthAttempts: [],
  auditLogs: [],
  aiPricing: [],
  designStates: [],
  buildChecklist: {
    dataModelGaps: [],
    apiGroups: [],
    suggestedOrder: [],
    boundary: [],
  },
};

function randomHex8() {
  return Math.random().toString(16).slice(2, 10).padEnd(8, '0');
}

function nowTime() {
  return new Date().toTimeString().slice(0, 5);
}

export const useSuperAdminStore = create<SuperAdminState>((set, get) => ({
  ...EMPTY_PAYLOAD,
  activeSection: 'colleges',
  loading: false,
  initialized: false,
  error: null,
  usingFallback: false,

  setActiveSection: (activeSection) => set({ activeSection }),

  fetchDashboardData: async (force = false) => {
    if (get().loading) return;
    if (get().initialized && !force) return;

    set({ loading: true, error: null });
    try {
      const payload = await api.get<SuperAdminPayload>('/super-admin/overview');
      set({
        ...payload,
        loading: false,
        initialized: true,
        error: null,
        usingFallback: false,
      });
    } catch (err) {
      if (isLocalEnv()) {
        set({
          ...structuredClone(SUPER_ADMIN_FALLBACK_DATA),
          loading: false,
          initialized: true,
          error: null,
          usingFallback: true,
        });
        return;
      }

      const message =
        err instanceof ApiError ? err.message : 'Failed to load platform telemetry.';
      set({
        ...EMPTY_PAYLOAD,
        loading: false,
        initialized: true,
        error: message,
        usingFallback: false,
      });
    }
  },

  onboardTenant: async ({ name, code, domain, cluster }) => {
    const cleanCode = code.trim().toUpperCase();
    const newTenant: TenantRecord = {
      id: `ten_${randomHex8()}`,
      name: name.trim(),
      code: cleanCode,
      domain: domain.trim().toLowerCase(),
      status: 'provisioning',
      database: `t_${randomHex8()}`,
      cluster,
      schemaCurrent: null,
      schemaTarget: 3,
      migration: 'pending',
      createdAt: new Date().toISOString(),
    };

    const newJob: OnboardingJobRecord = {
      id: `job_${randomHex8().slice(0, 4)}`,
      tenantName: newTenant.name,
      tenantCode: newTenant.code,
      type: 'provision_db',
      status: 'running',
      progress: 15,
      startedAt: new Date().toISOString(),
    };

    if (!get().usingFallback) {
      await api.post('/super-admin/tenants', { name, code: cleanCode, domain, cluster });
      await get().fetchDashboardData(true);
      return;
    }

    set((state) => ({
      tenants: [newTenant, ...state.tenants],
      jobs: [newJob, ...state.jobs],
      clusters: state.clusters.map((c) =>
        c.shortName === cluster
          ? { ...c, usedTenants: Math.min(c.maxTenants, c.usedTenants + 1) }
          : c,
      ),
      auditLogs: [
        {
          id: `aud_${randomHex8().slice(0, 4)}`,
          time: nowTime(),
          identity: 'Owner One',
          college: newTenant.name,
          event: 'onboard',
          result: 'success',
          ip: '127.0.0.1',
          correlation: `c-${randomHex8().slice(0, 4)}`,
        },
        ...state.auditLogs,
      ],
    }));
  },

  updateTenantStatus: (id, status) => {
    set((state) => ({
      tenants: state.tenants.map((t) => (t.id === id ? { ...t, status } : t)),
    }));
  },

  runTenantMigration: (id) => {
    set((state) => ({
      tenants: state.tenants.map((t) =>
        t.id === id
          ? {
              ...t,
              status: t.status === 'failed' || t.status === 'provisioning' ? 'active' : t.status,
              schemaCurrent: t.schemaTarget,
              migration: 'completed',
            }
          : t,
      ),
    }));
  },

  reviewOnboardingRequest: (id, decision) => {
    set((state) => ({
      onboardingRequests: state.onboardingRequests.map((r) =>
        r.id === id ? { ...r, status: decision } : r,
      ),
    }));
  },

  retryJob: (id) => {
    set((state) => ({
      jobs: state.jobs.map((j) =>
        j.id === id ? { ...j, status: 'running', progress: 50, error: undefined } : j,
      ),
    }));
  },

  addCluster: ({ name, region, maxTenants, pgVersion }) => {
    const cleanName = name.trim().toLowerCase();
    const shortName = cleanName.replace(/^cluster-/, '');
    const cluster: ClusterRecord = {
      id: `cls_${randomHex8().slice(0, 4)}`,
      name: cleanName.startsWith('cluster-') ? cleanName : `cluster-${cleanName}`,
      shortName,
      region,
      status: 'active',
      usedTenants: 0,
      maxTenants,
      pgVersion,
      cpuPercent: 6,
      storageUsedGb: 4,
      storageMaxGb: maxTenants * 50,
    };
    set((state) => ({ clusters: [...state.clusters, cluster] }));
  },

  replayOutboxEvent: (id) => {
    set((state) => ({
      outboxEvents: state.outboxEvents.map((ev) =>
        (!id && ev.status === 'failed') || ev.id === id
          ? { ...ev, status: 'processed', attempts: ev.attempts + 1, processed: nowTime() }
          : ev,
      ),
    }));
  },

  addDomain: ({ domain, college, type }) => {
    const rec: CollegeDomainRecord = {
      id: `dom_${randomHex8().slice(0, 4)}`,
      domain: domain.trim().toLowerCase(),
      college,
      type,
      verification: 'pending',
      verifiedAt: 'not yet',
    };
    set((state) => ({ collegeDomains: [rec, ...state.collegeDomains] }));
  },

  recheckDomainVerification: (id) => {
    set((state) => ({
      collegeDomains: state.collegeDomains.map((d) =>
        (!id && d.verification === 'pending') || d.id === id
          ? { ...d, verification: 'verified', verifiedAt: 'today' }
          : d,
      ),
    }));
  },

  revokeDomain: (id) => {
    set((state) => ({
      collegeDomains: state.collegeDomains.map((d) =>
        d.id === id ? { ...d, verification: 'revoked', verifiedAt: 'revoked' } : d,
      ),
    }));
  },

  toggleSsoEnforced: (id) => {
    set((state) => ({
      ssoProviders: state.ssoProviders.map((p) =>
        p.id === id ? { ...p, enforced: !p.enforced, enabled: !p.enforced || p.enabled } : p,
      ),
    }));
  },

  toggleIdentityStatus: (id) => {
    set((state) => ({
      identities: state.identities.map((ident: GlobalIdentityRecord) =>
        ident.id === id
          ? { ...ident, status: ident.status === 'active' ? 'suspended' : 'active' }
          : ident,
      ),
    }));
  },

  invitePlatformMember: ({ name, email, role }) => {
    const member: PlatformTeamMember = {
      id: `tm_${randomHex8().slice(0, 4)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      mfaEnabled: false,
      status: 'invited',
    };
    set((state) => ({ platformTeam: [member, ...state.platformTeam] }));
  },

  approveSupportGrant: (id) => {
    set((state) => ({
      supportGrants: state.supportGrants.map((g) =>
        g.id === id ? { ...g, status: 'active' } : g,
      ),
    }));
  },

  revokeSupportGrant: (id) => {
    set((state) => ({
      supportGrants: state.supportGrants.map((g) =>
        g.id === id ? { ...g, status: 'revoked' } : g,
      ),
    }));
  },

  grantSupportAccess: ({ tenantName, requestedBy, reason, scope }) => {
    const grant: SupportAccessRecord = {
      id: `sup_${randomHex8().slice(0, 4)}`,
      tenantName,
      requestedBy,
      reason,
      scope,
      status: 'active',
      expiresAt: new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString(),
    };
    set((state) => ({ supportGrants: [grant, ...state.supportGrants] }));
  },

  revokeSession: (id) => {
    set((state) => ({
      sessions: state.sessions.filter((s) => s.id !== id),
    }));
  },

  sendInvitation: ({ college, type }) => {
    const inv: InvitationRecord = {
      id: `inv_${randomHex8().slice(0, 4)}`,
      college,
      type,
      invitedBy: 'Owner One',
      status: 'pending',
      expires: '7d',
    };
    set((state) => ({ invitations: [inv, ...state.invitations] }));
  },

  resendInvitation: (id) => {
    set((state) => ({
      invitations: state.invitations.map((inv) =>
        inv.id === id ? { ...inv, status: 'pending', expires: '7d' } : inv,
      ),
    }));
  },

  revokeInvitation: (id) => {
    set((state) => ({
      invitations: state.invitations.map((inv) =>
        inv.id === id ? { ...inv, status: 'revoked', expires: 'revoked' } : inv,
      ),
    }));
  },

  toggleOperatorMfa: () => {
    set((state) => ({
      operatorMfa: {
        ...state.operatorMfa,
        mfaEnrolled: !state.operatorMfa.mfaEnrolled,
        lastVerified: nowTime(),
      },
    }));
  },

  toggleAiModel: (id) => {
    set((state) => ({
      aiPricing: state.aiPricing.map((m) => (m.id === id ? { ...m, enabled: !m.enabled } : m)),
    }));
  },
}));
