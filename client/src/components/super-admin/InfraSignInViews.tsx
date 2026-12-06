import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import { cn, fmtDateTime } from '@/lib/utils';
import { useSuperAdminStore } from '@/store/superAdmin';
import { toast } from '@/store/toast';

function PageTop({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

function TableCard({
  title,
  tableName,
  children,
}: {
  title: string;
  tableName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="px-5 pt-4 pb-2">
        <div className="text-sm font-semibold text-slate-900">{title}</div>
        <div className="text-xs text-slate-400">{tableName}</div>
      </div>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function SignInMfaView() {
  const mfa = useSuperAdminStore((s) => s.operatorMfa);
  const toggleOperatorMfa = useSuperAdminStore((s) => s.toggleOperatorMfa);

  return (
    <div className="space-y-5">
      <PageTop
        title="Sign in & MFA"
        subtitle="Platform operator authentication and hardware/TOTP enforcement"
        actions={
          <Button variant="secondary" size="sm" onClick={toggleOperatorMfa}>
            {mfa.mfaEnrolled ? 'Rotate MFA' : 'Enroll MFA'}
          </Button>
        }
      />
      <TableCard title="Current operator" tableName="platform_operators">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Email</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Method</th>
              <th className="px-4 py-2.5">MFA status</th>
              <th className="px-4 py-2.5">Recovery codes</th>
              <th className="px-5 py-2.5">Last verified</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="px-5 py-3 text-slate-900">{mfa.email}</td>
              <td className="px-4 py-3 text-slate-600">{mfa.role}</td>
              <td className="px-4 py-3 text-slate-600">{mfa.method}</td>
              <td className="px-4 py-3 text-slate-600">
                {mfa.mfaEnrolled ? 'enrolled' : 'pending'}
              </td>
              <td className="px-4 py-3 text-slate-600">{mfa.recoveryCodesRemaining}</td>
              <td className="px-5 py-3 text-slate-600">{mfa.lastVerified}</td>
            </tr>
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function OverviewView() {
  const tenants = useSuperAdminStore((s) => s.tenants);
  const clusters = useSuperAdminStore((s) => s.clusters);
  const jobs = useSuperAdminStore((s) => s.jobs);
  const outboxEvents = useSuperAdminStore((s) => s.outboxEvents);
  const setActiveSection = useSuperAdminStore((s) => s.setActiveSection);

  const failedJobs = jobs.filter((j) => j.status === 'failed').length;
  const failedOutbox = outboxEvents.filter((e) => e.status === 'failed').length;

  return (
    <div className="space-y-5">
      <PageTop
        title="Platform overview"
        subtitle="Operational health across tenants, infrastructure, and security"
        actions={
          <Button variant="secondary" size="sm" onClick={() => setActiveSection('colleges')}>
            View colleges
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Colleges</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{tenants.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Clusters</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{clusters.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Failed jobs</div>
          <div className="mt-2 text-2xl font-bold text-red-600">{failedJobs}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Failed outbox events</div>
          <div className="mt-2 text-2xl font-bold text-red-600">{failedOutbox}</div>
        </div>
      </div>
    </div>
  );
}

export function OnboardingRequestsView() {
  const requests = useSuperAdminStore((s) => s.onboardingRequests);
  const reviewOnboardingRequest = useSuperAdminStore((s) => s.reviewOnboardingRequest);

  return (
    <div className="space-y-5">
      <PageTop
        title="Onboarding requests"
        subtitle="Public college sign-up requests awaiting platform approval"
      />
      <TableCard title="Requests" tableName="onboarding_requests">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">College</th>
              <th className="px-4 py-2.5">Domain</th>
              <th className="px-4 py-2.5">Requester</th>
              <th className="px-4 py-2.5">Submitted</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-5 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {requests.map((req) => (
              <tr key={req.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 font-medium text-slate-900">
                  {req.collegeName} ({req.code})
                </td>
                <td className="px-4 py-3 text-slate-600">{req.domain}</td>
                <td className="px-4 py-3 text-slate-600">{req.requesterEmail}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{fmtDateTime(req.submittedAt)}</td>
                <td className="px-4 py-3 text-slate-600">{req.status}</td>
                <td className="px-5 py-3 text-right space-x-2">
                  {req.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          reviewOnboardingRequest(req.id, 'approved');
                          toast.success(`Approved ${req.collegeName}`);
                        }}
                        className="text-xs font-medium text-blue-600 hover:underline"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          reviewOnboardingRequest(req.id, 'rejected');
                          toast.info(`Rejected ${req.collegeName}`);
                        }}
                        className="text-xs font-medium text-red-600 hover:underline"
                      >
                        Reject
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function ProvisioningJobsView() {
  const jobs = useSuperAdminStore((s) => s.jobs);
  const retryJob = useSuperAdminStore((s) => s.retryJob);

  return (
    <div className="space-y-5">
      <PageTop
        title="Provisioning jobs"
        subtitle="Tenant database provisioning, schema migrations, and seed tasks"
      />
      <TableCard title="Jobs" tableName="provisioning_jobs">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Job</th>
              <th className="px-4 py-2.5">College</th>
              <th className="px-4 py-2.5">Task</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Progress</th>
              <th className="px-5 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobs.map((job) => (
              <tr key={job.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 font-mono text-xs text-slate-600">{job.id}</td>
                <td className="px-4 py-3 text-slate-900">
                  {job.tenantName} ({job.tenantCode})
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{job.type}</td>
                <td className="px-4 py-3 text-xs text-slate-600">
                  {job.status}
                  {job.error && <div className="mt-0.5 text-red-600">{job.error}</div>}
                </td>
                <td className="px-4 py-3 text-xs text-slate-600">{job.progress}%</td>
                <td className="px-5 py-3 text-right">
                  {job.status === 'failed' ? (
                    <button
                      type="button"
                      onClick={() => {
                        retryJob(job.id);
                        toast.success(`Retrying job ${job.id}`);
                      }}
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Retry
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function DatabaseClustersView() {
  const clusters = useSuperAdminStore((s) => s.clusters);
  const addCluster = useSuperAdminStore((s) => s.addCluster);

  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [region, setRegion] = useState('ap-south-1');
  const [maxTenants, setMaxTenants] = useState('10');
  const [pgVersion, setPgVersion] = useState('PostgreSQL 16.4');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addCluster({ name, region, maxTenants: Number(maxTenants) || 10, pgVersion });
    toast.success(`Cluster ${name.trim()} registered`);
    setOpen(false);
    setName('');
  };

  return (
    <div className="space-y-5">
      <PageTop
        title="Database clusters"
        subtitle="PostgreSQL tenant pools and capacity"
        actions={
          <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
            Add cluster
          </Button>
        }
      />
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {clusters.map((c) => {
          const pct = c.maxTenants > 0 ? Math.round((c.usedTenants / c.maxTenants) * 100) : 0;
          return (
            <div key={c.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-900">{c.name}</span>
                <span className="text-slate-500">
                  {c.usedTenants} of {c.maxTenants} tenants
                </span>
              </div>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-blue-600" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-2 text-xs text-slate-400">
                {c.region} · {c.pgVersion} · {c.status}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={open} onOpenChange={setOpen} title="Add database cluster">
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Cluster identifier" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. cluster-mumbai-03"
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Region">
              <Select value={region} onChange={(e) => setRegion(e.target.value)}>
                <option value="ap-south-1">ap-south-1</option>
                <option value="ap-southeast-1">ap-southeast-1</option>
                <option value="us-east-1">us-east-1</option>
              </Select>
            </Field>
            <Field label="Max tenants">
              <Input
                type="number"
                min={1}
                value={maxTenants}
                onChange={(e) => setMaxTenants(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Engine version">
            <Input value={pgVersion} onChange={(e) => setPgVersion(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Register cluster</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function DatabasesMigrationsView() {
  const tenants = useSuperAdminStore((s) => s.tenants);
  const runTenantMigration = useSuperAdminStore((s) => s.runTenantMigration);

  return (
    <div className="space-y-5">
      <PageTop
        title="Databases & migrations"
        subtitle="Per-tenant schema versions and migration rollout"
      />
      <TableCard title="Tenant databases" tableName="tenant_databases">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Database</th>
              <th className="px-4 py-2.5">College</th>
              <th className="px-4 py-2.5">Cluster</th>
              <th className="px-4 py-2.5">Schema</th>
              <th className="px-4 py-2.5">Migration</th>
              <th className="px-5 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tenants.map((t) => (
              <tr key={t.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 font-mono text-xs text-slate-700">{t.database}</td>
                <td className="px-4 py-3 text-slate-900">{t.name}</td>
                <td className="px-4 py-3 text-slate-600">{t.cluster}</td>
                <td className="px-4 py-3 text-slate-600">
                  {t.schemaCurrent ?? '—'} / {t.schemaTarget}
                </td>
                <td className="px-4 py-3 text-slate-600">{t.migration}</td>
                <td className="px-5 py-3 text-right">
                  {t.migration !== 'completed' ? (
                    <button
                      type="button"
                      onClick={() => {
                        runTenantMigration(t.id);
                        toast.success(`Migrated ${t.database}`);
                      }}
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Run migration
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">up to date</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function EventOutboxView() {
  const outboxEvents = useSuperAdminStore((s) => s.outboxEvents);
  const replayOutboxEvent = useSuperAdminStore((s) => s.replayOutboxEvent);

  return (
    <div className="space-y-5">
      <PageTop
        title="Platform event outbox"
        subtitle="Delivery of platform events"
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              replayOutboxEvent();
              toast.success('Replayed failed outbox events');
            }}
          >
            Replay event
          </Button>
        }
      />
      <TableCard title="Events" tableName="platform_outbox (payload shown redacted)">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Event</th>
              <th className="px-4 py-2.5">Aggregate</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Attempts</th>
              <th className="px-4 py-2.5">Available</th>
              <th className="px-5 py-2.5">Processed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {outboxEvents.map((ev) => (
              <tr key={ev.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{ev.event}</td>
                <td className="px-4 py-3 text-slate-700">{ev.aggregate}</td>
                <td className="px-4 py-3 text-slate-700">{ev.status}</td>
                <td className="px-4 py-3 text-slate-700">{ev.attempts}</td>
                <td className="px-4 py-3 text-slate-700">{ev.available}</td>
                <td className="px-5 py-3 text-slate-700">{ev.processed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function DomainsView() {
  const domains = useSuperAdminStore((s) => s.collegeDomains);
  const tenants = useSuperAdminStore((s) => s.tenants);
  const addDomain = useSuperAdminStore((s) => s.addDomain);
  const recheckDomainVerification = useSuperAdminStore((s) => s.recheckDomainVerification);
  const revokeDomain = useSuperAdminStore((s) => s.revokeDomain);

  const [addOpen, setAddOpen] = useState(false);
  const [newDomain, setNewDomain] = useState('');
  const [college, setCollege] = useState('');
  const [type, setType] = useState<'primary' | 'workspace'>('workspace');

  const handleOpenAdd = () => {
    setCollege(tenants[0]?.name.split(' ')[0] ?? 'Northfield');
    setNewDomain('');
    setAddOpen(true);
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.trim()) return;
    addDomain({ domain: newDomain, college, type });
    toast.success(`Added domain ${newDomain.trim()}`);
    setAddOpen(false);
  };

  const pendingDomain = domains.find((d) => d.verification === 'pending');

  return (
    <div className="space-y-5">
      <PageTop
        title="College domains"
        subtitle="Verification and revocation"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={handleOpenAdd}>
              Add domain
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                recheckDomainVerification();
                toast.success('Re-checked pending domain DNS records');
              }}
            >
              Re-check verification
            </Button>
            <Button
              variant="dangerOutline"
              size="sm"
              onClick={() => {
                if (!pendingDomain) {
                  toast.info('Select a domain to revoke');
                  return;
                }
                revokeDomain(pendingDomain.id);
                toast.info(`Revoked ${pendingDomain.domain}`);
              }}
            >
              Revoke domain
            </Button>
          </>
        }
      />
      <TableCard title="Domains" tableName="college_domains">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Domain</th>
              <th className="px-4 py-2.5">College</th>
              <th className="px-4 py-2.5">Type</th>
              <th className="px-4 py-2.5">Verification</th>
              <th className="px-5 py-2.5">Verified</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {domains.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{d.domain}</td>
                <td className="px-4 py-3 text-slate-700">{d.college}</td>
                <td className="px-4 py-3 text-slate-700">{d.type}</td>
                <td className="px-4 py-3 text-slate-700">{d.verification}</td>
                <td className="px-5 py-3 text-slate-700">{d.verifiedAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>

      <Modal open={addOpen} onOpenChange={setAddOpen} title="Add college domain">
        <form onSubmit={handleAddSubmit} className="space-y-4">
          <Field label="Domain" required>
            <Input
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="e.g. students.harbor.example"
              required
            />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="College">
              <Input value={college} onChange={(e) => setCollege(e.target.value)} required />
            </Field>
            <Field label="Type">
              <Select
                value={type}
                onChange={(e) => setType(e.target.value as 'primary' | 'workspace')}
              >
                <option value="workspace">workspace</option>
                <option value="primary">primary</option>
              </Select>
            </Field>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Add domain</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function ProvidersSsoView() {
  const providers = useSuperAdminStore((s) => s.ssoProviders);
  const toggleSsoEnforced = useSuperAdminStore((s) => s.toggleSsoEnforced);

  return (
    <div className="space-y-5">
      <PageTop
        title="Providers & SSO"
        subtitle="Identity provider configuration and SSO enforcement per college"
      />
      <TableCard title="Identity providers" tableName="sso_providers">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">College</th>
              <th className="px-4 py-2.5">Provider</th>
              <th className="px-4 py-2.5">Issuer</th>
              <th className="px-4 py-2.5">Enforced</th>
              <th className="px-5 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {providers.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{p.college}</td>
                <td className="px-4 py-3 text-slate-700">{p.provider}</td>
                <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.issuer}</td>
                <td className="px-4 py-3 text-slate-700">{p.enforced ? 'enforced' : 'optional'}</td>
                <td className="px-5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSsoEnforced(p.id)}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    {p.enforced ? 'Relax' : 'Enforce'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function ModelPricingView() {
  const aiPricing = useSuperAdminStore((s) => s.aiPricing);
  const toggleAiModel = useSuperAdminStore((s) => s.toggleAiModel);

  return (
    <div className="space-y-5">
      <PageTop
        title="Model pricing"
        subtitle="Token rates, platform markup, and monthly credit quotas"
      />
      <TableCard title="Models" tableName="ai_model_pricing">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5">Model</th>
              <th className="px-4 py-2.5">Provider</th>
              <th className="px-4 py-2.5">Input / 1M</th>
              <th className="px-4 py-2.5">Output / 1M</th>
              <th className="px-4 py-2.5">Markup</th>
              <th className="px-4 py-2.5">Monthly quota</th>
              <th className="px-5 py-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {aiPricing.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 font-mono text-xs text-slate-900">{item.model}</td>
                <td className="px-4 py-3 text-slate-700">{item.provider}</td>
                <td className="px-4 py-3 text-slate-700">${item.inputPer1MTokensUsd.toFixed(2)}</td>
                <td className="px-4 py-3 text-slate-700">${item.outputPer1MTokensUsd.toFixed(2)}</td>
                <td className="px-4 py-3 text-slate-700">{item.markupPercent}%</td>
                <td className="px-4 py-3 text-slate-700">
                  {item.monthlyQuotaCredits.toLocaleString()} credits
                </td>
                <td className="px-5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleAiModel(item.id)}
                    className={cn(
                      'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium',
                      item.enabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-600',
                    )}
                  >
                    {item.enabled ? 'enabled' : 'disabled'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function EmptyErrorStatesView() {
  const designStates = useSuperAdminStore((s) => s.designStates);

  return (
    <div className="space-y-5">
      <PageTop
        title="Empty, loading and error states"
        subtitle="Applies to every screen"
      />
      <TableCard title="States" tableName="Design rules">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5 w-56">State</th>
              <th className="px-4 py-2.5">What to show</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {designStates.map((row) => (
              <tr key={row.state} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{row.state}</td>
                <td className="px-4 py-3 text-slate-700">{row.whatToShow}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}

export function BuildChecklistView() {
  const checklist = useSuperAdminStore((s) => s.buildChecklist);

  return (
    <div className="space-y-5">
      <PageTop
        title="Build checklist"
        subtitle="Decide and build these before implementing the screens"
      />

      <TableCard title="Data model gaps" tableName="Not in AGENTS.md">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5 w-72">Gap</th>
              <th className="px-4 py-2.5">Why it matters</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {checklist.dataModelGaps.map((row) => (
              <tr key={row.gap} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{row.gap}</td>
                <td className="px-4 py-3 text-slate-700">{row.whyItMatters}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>

      <TableCard title="API groups to add" tableName="Only 3 endpoints exist today">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5 w-72">Group</th>
              <th className="px-4 py-2.5">Operations</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {checklist.apiGroups.map((row) => (
              <tr key={row.group} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{row.group}</td>
                <td className="px-4 py-3 text-slate-700">{row.operations}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>

      <TableCard title="Suggested order" tableName="Phases">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5 w-72">Phase</th>
              <th className="px-4 py-2.5">Scope</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {checklist.suggestedOrder.map((row) => (
              <tr key={row.phase} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{row.phase}</td>
                <td className="px-4 py-3 text-slate-700">{row.scope}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>

      <TableCard title="Boundary" tableName="Tenant isolation">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
              <th className="px-5 py-2.5 w-72">Rule</th>
              <th className="px-4 py-2.5">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {checklist.boundary.map((row) => (
              <tr key={row.rule} className="hover:bg-slate-50/70">
                <td className="px-5 py-3 text-slate-900">{row.rule}</td>
                <td className="px-4 py-3 text-slate-700">{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableCard>
    </div>
  );
}
