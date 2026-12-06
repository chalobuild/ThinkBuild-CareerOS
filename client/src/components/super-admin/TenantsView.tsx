import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Field, Input, Select } from '@/components/ui/form';
import type { TenantRecord, TenantStatus } from '@/data/superAdminFallback';
import { cn } from '@/lib/utils';
import { useSuperAdminStore } from '@/store/superAdmin';
import { toast } from '@/store/toast';

const STATUS_FILTERS: Array<'all' | TenantStatus> = [
  'all',
  'active',
  'provisioning',
  'failed',
  'suspended',
];

const STATUS_BADGE_CLASSES: Record<TenantStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  provisioning: 'bg-blue-50 text-blue-700 border-blue-200/80',
  failed: 'bg-red-50 text-red-700 border-red-200/80',
  suspended: 'bg-slate-100 text-slate-600 border-slate-200/80',
};

export function TenantsView() {
  const tenants = useSuperAdminStore((s) => s.tenants);
  const clusters = useSuperAdminStore((s) => s.clusters);
  const usingFallback = useSuperAdminStore((s) => s.usingFallback);
  const onboardTenant = useSuperAdminStore((s) => s.onboardTenant);
  const updateTenantStatus = useSuperAdminStore((s) => s.updateTenantStatus);
  const runTenantMigration = useSuperAdminStore((s) => s.runTenantMigration);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | TenantStatus>('all');
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [selectedTenant, setSelectedTenant] = useState<TenantRecord | null>(null);

  const [formName, setFormName] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formDomain, setFormDomain] = useState('');
  const [formCluster, setFormCluster] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const stats = useMemo(() => {
    const total = tenants.length;
    const active = tenants.filter((t) => t.status === 'active').length;
    const provisioning = tenants.filter((t) => t.status === 'provisioning').length;
    const failedCount = tenants.filter((t) => t.status === 'failed').length;
    const behindSchemaCount = tenants.filter(
      (t) => t.status !== 'failed' && t.schemaCurrent !== null && t.schemaCurrent < t.schemaTarget,
    ).length;

    return {
      total,
      active,
      provisioning,
      needsAttention: failedCount + behindSchemaCount,
      failedCount,
      behindSchemaCount,
    };
  }, [tenants]);

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q) ||
        t.domain.toLowerCase().includes(q)
      );
    });
  }, [tenants, search, statusFilter]);

  const handleOpenOnboard = () => {
    setFormName('');
    setFormCode('');
    setFormDomain('');
    setFormCluster(clusters[0]?.shortName ?? '');
    setOnboardOpen(true);
  };

  const handleOnboardSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formCode.trim() || !formDomain.trim() || !formCluster) return;
    setSubmitting(true);
    try {
      await onboardTenant({
        name: formName,
        code: formCode,
        domain: formDomain,
        cluster: formCluster,
      });
      toast.success(`Onboarding started for ${formName.trim()}`);
      setOnboardOpen(false);
    } catch {
      toast.error('Failed to onboard college');
    } finally {
      setSubmitting(false);
    }
  };

  const activeManagedTenant = selectedTenant
    ? tenants.find((t) => t.id === selectedTenant.id) ?? selectedTenant
    : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Tenants</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Every college, its database and migration state
            {usingFallback ? ' · sample data' : ''}
          </p>
        </div>
        <Button
          onClick={handleOpenOnboard}
          className="bg-blue-600 text-white hover:bg-blue-700 shadow-sm"
        >
          Onboard college
        </Button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Total colleges</div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{stats.total}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Active</div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{stats.active}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Provisioning</div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {stats.provisioning}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Needs attention</div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-red-600">
            {stats.needsAttention}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {stats.failedCount} failed job · {stats.behindSchemaCount} behind schema
          </div>
        </div>
      </div>

      {/* Cluster Capacity Row */}
      {clusters.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {clusters.map((cluster) => {
            const pct =
              cluster.maxTenants > 0
                ? Math.min(100, Math.round((cluster.usedTenants / cluster.maxTenants) * 100))
                : 0;
            return (
              <div
                key={cluster.id}
                className="rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">{cluster.name}</span>
                  <span className="text-slate-500">
                    {cluster.usedTenants} of {cluster.maxTenants} tenants
                  </span>
                </div>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="mt-2 text-xs text-slate-400">
                  {cluster.region} · {cluster.status}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Tenants Table Card */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, code or domain"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
            />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setStatusFilter(status)}
                  className={cn(
                    'rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                  )}
                >
                  {status}
                </button>
              );
            })}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-medium text-slate-500">
                <th className="px-5 py-3">College</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Database</th>
                <th className="px-4 py-3">Cluster</th>
                <th className="px-4 py-3">Schema</th>
                <th className="px-4 py-3">Migration</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTenants.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-sm text-slate-500">
                    No colleges match the current filter.
                  </td>
                </tr>
              ) : (
                filteredTenants.map((tenant) => (
                  <tr key={tenant.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-slate-900">{tenant.name}</div>
                      <div className="mt-0.5 text-xs text-slate-400">
                        {tenant.code} · {tenant.domain}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
                          STATUS_BADGE_CLASSES[tenant.status],
                        )}
                      >
                        {tenant.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                      {tenant.database}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{tenant.cluster}</td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">
                      {tenant.schemaCurrent === null ? '—' : tenant.schemaCurrent} /{' '}
                      {tenant.schemaTarget}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600">{tenant.migration}</td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedTenant(tenant)}
                        className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Onboard College Modal */}
      <Modal
        open={onboardOpen}
        onOpenChange={setOnboardOpen}
        title="Onboard college"
        description="Provision an isolated database tenant and assign it to a cluster."
      >
        <form onSubmit={handleOnboardSubmit} className="space-y-4">
          <Field label="College name" required>
            <Input
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Oakridge Institute of Science"
              required
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Short code" required>
              <Input
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                placeholder="e.g. OIS"
                maxLength={8}
                required
              />
            </Field>
            <Field label="Primary domain" required>
              <Input
                value={formDomain}
                onChange={(e) => setFormDomain(e.target.value)}
                placeholder="e.g. oakridge.example"
                required
              />
            </Field>
          </div>
          <Field label="Target database cluster" required>
            <Select value={formCluster} onChange={(e) => setFormCluster(e.target.value)}>
              {clusters.map((c) => (
                <option key={c.id} value={c.shortName}>
                  {c.name} ({c.region} · {c.usedTenants}/{c.maxTenants})
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setOnboardOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              Start provisioning
            </Button>
          </div>
        </form>
      </Modal>

      {/* Manage Tenant Modal */}
      <Modal
        open={Boolean(activeManagedTenant)}
        onOpenChange={(open) => !open && setSelectedTenant(null)}
        title={activeManagedTenant?.name ?? 'Manage tenant'}
        description={
          activeManagedTenant
            ? `${activeManagedTenant.code} · ${activeManagedTenant.domain} · ${activeManagedTenant.database}`
            : undefined
        }
      >
        {activeManagedTenant && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <div className="text-slate-500">Status</div>
                <div className="mt-1 font-medium capitalize text-slate-900">
                  {activeManagedTenant.status}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Cluster</div>
                <div className="mt-1 font-medium text-slate-900">{activeManagedTenant.cluster}</div>
              </div>
              <div>
                <div className="text-slate-500">Schema version</div>
                <div className="mt-1 font-medium text-slate-900">
                  {activeManagedTenant.schemaCurrent ?? '—'} / {activeManagedTenant.schemaTarget}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Migration state</div>
                <div className="mt-1 font-medium capitalize text-slate-900">
                  {activeManagedTenant.migration}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap gap-2">
                {activeManagedTenant.migration !== 'completed' && (
                  <Button
                    size="sm"
                    onClick={() => {
                      runTenantMigration(activeManagedTenant.id);
                      toast.success(`Schema migration completed for ${activeManagedTenant.code}`);
                    }}
                  >
                    Run schema migration
                  </Button>
                )}
                {activeManagedTenant.status !== 'suspended' ? (
                  <Button
                    size="sm"
                    variant="dangerOutline"
                    onClick={() => {
                      updateTenantStatus(activeManagedTenant.id, 'suspended');
                      toast.info(`${activeManagedTenant.code} suspended`);
                    }}
                  >
                    Suspend tenant
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      updateTenantStatus(activeManagedTenant.id, 'active');
                      toast.success(`${activeManagedTenant.code} reactivated`);
                    }}
                  >
                    Reactivate tenant
                  </Button>
                )}
              </div>
              <Button variant="ghost" size="sm" onClick={() => setSelectedTenant(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
