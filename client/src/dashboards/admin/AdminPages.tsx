import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, Plus, Users, Wallet, ShieldCheck, ScrollText, Download, Check, AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, CardTitle, CardDescription, Skeleton, StatCard, StatusBadge } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Pagination, Table, TableSkeleton, Td, Th } from '@/components/ui/table';
import { useAct, useGet } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { api, type Paged } from '@/lib/api';
import { fmtDateTime, fmtInr, titleCase } from '@/lib/utils';
import { PaymentsLedger } from '@/pages/ExtraPages';
import { confirmDialog } from '@/store/dialog';

export function AdminHome() {
  const { data, isLoading, error, refetch } = useGet<{
    totals: Record<string, number>;
    attention: Record<string, number>;
    signupsByMonth: { month: string; count: number }[];
    revenueByMonth: { month: string; amount: number }[];
  }>('/admin/stats');

  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const t = data?.totals;

  const Chart = ({ d, k, fmt }: { d: { month: string }[]; k: string; fmt?: (n: number) => string }) =>
    d.length ? (
      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={d} margin={{ left: -10, top: 10, right: 10, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="hsl(220 14% 90%)" strokeDasharray="3 3" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip formatter={(v: number) => (fmt ? [fmt(v), 'Value'] : [v, 'Total'])} />
            <Area dataKey={k} stroke="hsl(226 70% 48%)" fill="hsl(226 80% 96%)" strokeWidth={2} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    ) : (
      <div className="py-16 text-center text-xs text-muted-foreground">No historical records available in this period.</div>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/70 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              CareerOS Platform Administration
            </h1>
            <Badge tone="accent">ThinkBuild Core</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Multi-tenant control plane, institutional subscription governance, and platform-wide telemetry.
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Onboarded Colleges" value={t?.colleges} hint="Institutional tenants" loading={isLoading} />
        <StatCard label="Total Students" value={t?.students?.toLocaleString('en-IN')} hint="Enrolled across campuses" loading={isLoading} />
        <StatCard label="Corporate Recruiters" value={t?.recruiters} hint="Verified hiring partners" loading={isLoading} />
        <StatCard label="Alumni Mentors" value={t?.alumni} hint="Registered alumni" loading={isLoading} />
        <StatCard label="Placement Officers" value={t?.tpos} hint="Campus TPO administrators" loading={isLoading} />
        <StatCard label="Active Subscriptions" value={t?.activeSubscriptions} hint="Colleges with active billing" loading={isLoading} />
        <StatCard label="Total Revenue Collected" value={t ? fmtInr(t.revenueInr) : undefined} hint="Cumulative payments" loading={isLoading} />
        <StatCard
          label="Requires Action"
          value={data ? data.attention.pendingColleges + data.attention.pendingRecruiters + data.attention.openReports : undefined}
          hint={data ? `${data.attention.pendingRecruiters} recruiters · ${data.attention.openReports} reports` : undefined}
          loading={isLoading}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-sm">Institutional Growth & Sign-Ups</CardTitle>
            <CardDescription className="text-2xs">Monthly user growth across all roles</CardDescription>
          </CardHeader>
          <CardBody>{isLoading ? <Skeleton className="h-56" /> : <Chart d={data!.signupsByMonth} k="count" />}</CardBody>
        </Card>

        <Card className="shadow-card">
          <CardHeader>
            <CardTitle className="text-sm">Platform Subscription Revenue</CardTitle>
            <CardDescription className="text-2xs">Monthly billing collected from educational institutions</CardDescription>
          </CardHeader>
          <CardBody>
            {isLoading ? <Skeleton className="h-56" /> : <Chart d={data!.revenueByMonth} k="amount" fmt={fmtInr} />}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}

export function AdminColleges() {
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [created, setCreated] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useGet<
    Paged<{
      id: string;
      name: string;
      code: string;
      city?: string;
      status: string;
      _count: { students: number };
      subscription?: { status: string; plan: { name: string; maxStudents: number } };
    }>
  >('/admin/colleges', { page });

  const plans = useGet<{ plans: { id: string; name: string }[] }>('/admin/plans');
  const [f, setF] = useState({
    name: '',
    code: '',
    city: '',
    state: '',
    departments: '',
    tpoName: '',
    tpoEmail: '',
    planId: '',
  });

  const create = useAct(
    () =>
      api.post<{ tpoTemporaryPassword: string }>('/admin/colleges', {
        ...f,
        departments: f.departments.split(',').map((d) => d.trim()).filter(Boolean),
        planId: f.planId || undefined,
      }),
    {
      success: 'College onboarded and workspace created',
      invalidate: ['/admin'],
      onSuccess: (r) => {
        setOpen(false);
        setCreated(r.tpoTemporaryPassword);
      },
    }
  );

  const status = useAct(
    (v: { id: string; status: string }) => api.patch(`/admin/colleges/${v.id}/status`, { status: v.status }),
    { success: 'College status updated', invalidate: ['/admin'] }
  );

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.value });

  const [billing, setBilling] = useState<{ id: string; name: string } | null>(null);
  const [b, setB] = useState({ planId: '', status: 'ACTIVE', amount: '', ref: '' });

  const sub = useAct(
    async () => {
      await api.put(`/admin/colleges/${billing!.id}/subscription`, { planId: b.planId, status: b.status });
      if (b.amount) {
        await api.post(`/admin/colleges/${billing!.id}/payments`, {
          amountInr: Number(b.amount),
          reference: b.ref || undefined,
        });
      }
    },
    { success: 'Billing record saved', invalidate: ['/admin'], onSuccess: () => setBilling(null) }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="College Tenants & Workspaces"
        description="Multi-tenant institution administration, workspace codes, student quota tracking, and subscription tiers."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Onboard New College
          </Button>
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <TableSkeleton cols={6} />
      ) : !data?.data.length ? (
        <EmptyState title="No institutions onboarded yet" />
      ) : (
        <div className="space-y-4">
          <Table>
            <thead>
              <tr>
                <Th>Institution</Th>
                <Th>Tenant Code</Th>
                <Th>Student Quota Usage</Th>
                <Th>Subscription Plan</Th>
                <Th>Tenant Status</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.data.map((c) => {
                const max = c.subscription?.plan.maxStudents ?? 1000;
                const percent = Math.min(100, Math.round((c._count.students / max) * 100));
                return (
                  <tr key={c.id}>
                    <Td>
                      <div className="font-semibold text-foreground text-xs">{c.name}</div>
                      <div className="text-2xs text-muted-foreground">{c.city ?? 'Location not specified'}</div>
                    </Td>
                    <Td className="font-mono text-xs">{c.code}</Td>
                    <Td>
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-2xs text-muted-foreground">
                          <span>
                            {c._count.students} / {max.toLocaleString('en-IN')} seats
                          </span>
                          <span className="font-medium text-foreground">{percent}%</span>
                        </div>
                        <div className="h-1.5 w-32 overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full ${percent > 90 ? 'bg-danger' : 'bg-accent'}`}
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    </Td>
                    <Td className="text-xs">
                      {c.subscription ? (
                        <div className="space-y-0.5">
                          <span className="font-medium text-foreground">{c.subscription.plan.name}</span>
                          <span className="text-2xs text-muted-foreground block">{titleCase(c.subscription.status)}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">No active plan</span>
                      )}
                    </Td>
                    <Td>
                      <StatusBadge status={c.status} />
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setBilling({ id: c.id, name: c.name });
                            setB({ planId: '', status: 'ACTIVE', amount: '', ref: '' });
                          }}
                        >
                          Billing
                        </Button>
                        {c.status !== 'VERIFIED' ? (
                          <Button size="xs" variant="primary" onClick={() => status.mutate({ id: c.id, status: 'VERIFIED' })}>
                            {c.status === 'PENDING' ? 'Verify' : 'Reactivate'}
                          </Button>
                        ) : (
                          <Button
                            size="xs"
                            variant="ghost"
                            className="text-danger hover:text-danger hover:bg-danger-soft"
                            onClick={async () => {
                              if (
                                await confirmDialog({
                                  title: 'Suspend College Tenant',
                                  description: `Are you sure you want to suspend ${c.name}? All students and placement officers from this college will be blocked from logging in.`,
                                  tone: 'danger',
                                  confirmLabel: 'Suspend College',
                                })
                              ) {
                                status.mutate({ id: c.id, status: 'SUSPENDED' });
                              }
                            }}
                          >
                            Suspend
                          </Button>
                        )}
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}

      {open && (
        <Modal
          open
          onOpenChange={setOpen}
          title="Onboard New Educational Institution"
          description="Creates the isolated college workspace, initializes departments, and provisions the initial TPO account."
          size="lg"
        >
          <div className="grid gap-3 sm:grid-cols-2 pt-1 text-xs">
            <Field label="College / University Name" className="sm:col-span-2">
              <Input value={f.name} onChange={set('name')} placeholder="e.g. Indian Institute of Technology" />
            </Field>
            <Field label="College Workspace Code" hint="Unique identifier students enter during sign-up">
              <Input value={f.code} onChange={set('code')} placeholder="e.g. iit-delhi" />
            </Field>
            <Field label="Campus City">
              <Input value={f.city} onChange={set('city')} placeholder="e.g. New Delhi" />
            </Field>
            <Field label="Initial Academic Departments" hint="Comma separated, e.g. Computer Science, Electronics, Mechanical" className="sm:col-span-2">
              <Input value={f.departments} onChange={set('departments')} placeholder="Computer Science, Information Technology, Electronics" />
            </Field>
            <Field label="Primary Placement Officer Name">
              <Input value={f.tpoName} onChange={set('tpoName')} placeholder="e.g. Prof. Rajesh Sharma" />
            </Field>
            <Field label="TPO Official Email">
              <Input type="email" value={f.tpoEmail} onChange={set('tpoEmail')} placeholder="tpo@college.edu" />
            </Field>
            <Field label="Subscription Plan Tier" className="sm:col-span-2">
              <Select value={f.planId} onChange={set('planId')}>
                <option value="">Select Plan Tier</option>
                {plans.data?.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="flex justify-end gap-2 sm:col-span-2 pt-3 border-t border-border/60">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                loading={create.isPending}
                disabled={!f.name || !f.code || !f.tpoName || !f.tpoEmail}
                onClick={() => create.mutate()}
              >
                Provision Workspace
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {billing && (
        <Modal
          open
          onOpenChange={() => setBilling(null)}
          title={`Subscription & Billing: ${billing.name}`}
          description="Assign or modify institutional subscription tier and record payment receipts."
          size="md"
        >
          <div className="space-y-3 pt-1 text-xs">
            <Field label="Select Plan Tier">
              <Select value={b.planId} onChange={(e) => setB({ ...b, planId: e.target.value })}>
                <option value="">Select Plan</option>
                {plans.data?.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Subscription Status">
              <Select value={b.status} onChange={(e) => setB({ ...b, status: e.target.value })}>
                {['TRIALING', 'ACTIVE', 'PAST_DUE', 'CANCELLED'].map((x) => (
                  <option key={x} value={x}>
                    {titleCase(x)}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Payment Received (₹)" hint="Leave empty if billing separately">
                <Input inputMode="numeric" value={b.amount} onChange={(e) => setB({ ...b, amount: e.target.value })} />
              </Field>
              <Field label="Payment Reference / Transaction ID">
                <Input value={b.ref} onChange={(e) => setB({ ...b, ref: e.target.value })} placeholder="TXN-2026-..." />
              </Field>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="secondary" onClick={() => setBilling(null)}>
                Cancel
              </Button>
              <Button loading={sub.isPending} disabled={!b.planId} onClick={() => sub.mutate()}>
                Save Billing
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {created && (
        <Modal
          open
          onOpenChange={() => setCreated(null)}
          title="College Workspace Provisioned"
          description="Please share this temporary password securely with the Head of Placement. It will not be shown again."
          size="md"
        >
          <div className="space-y-3 pt-1">
            <code className="block rounded-lg bg-muted p-3 font-mono text-sm text-foreground select-all border border-border/80">
              {created}
            </code>
            <div className="flex justify-end pt-2 border-t border-border/60">
              <Button onClick={() => setCreated(null)}>Done</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function AdminUsers() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounce(q);

  const { data, isLoading, error, refetch } = useGet<
    Paged<{
      id: string;
      name: string;
      email: string;
      role: string;
      status: string;
      lastLoginAt?: string;
      college?: { name: string };
      recruiterProfile?: { company: { name: string } };
    }>
  >('/admin/users', { q: dq, role, status, page }, { keepPrevious: true });

  const set = useAct(
    (v: { id: string; status: string }) => api.patch(`/admin/users/${v.id}/status`, { status: v.status }),
    { success: 'User account status updated', invalidate: ['/admin'] }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform User Directory"
        description="Inspect registered users across all institutions, verify recruiter corporate accounts, and govern system access."
      />

      <div className="flex flex-wrap gap-2 border-b border-border/70 pb-3">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Input
            className="text-xs"
            placeholder="Search by user name or email..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            aria-label="Search users"
          />
        </div>

        <Select
          className="w-44 text-xs"
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          aria-label="Role"
        >
          <option value="">All User Roles</option>
          {['STUDENT', 'TPO', 'RECRUITER', 'ALUMNI', 'SUPER_ADMIN'].map((r) => (
            <option key={r} value={r}>
              {titleCase(r)}
            </option>
          ))}
        </Select>

        <Select
          className="w-40 text-xs"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Status"
        >
          <option value="">All Statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING">Pending Approval</option>
          <option value="SUSPENDED">Suspended</option>
        </Select>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <TableSkeleton cols={6} />
      ) : !data?.data.length ? (
        <EmptyState title="No users match query" />
      ) : (
        <div className="space-y-4">
          <Table>
            <thead>
              <tr>
                <Th>User Account</Th>
                <Th>Role</Th>
                <Th>Organization / College</Th>
                <Th>Last Authentication</Th>
                <Th>Account Status</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.data.map((u) => (
                <tr key={u.id}>
                  <Td>
                    <div className="font-semibold text-foreground text-xs">{u.name}</div>
                    <div className="text-2xs text-muted-foreground">{u.email}</div>
                  </Td>
                  <Td className="text-xs">{titleCase(u.role)}</Td>
                  <Td className="text-xs">{u.college?.name ?? u.recruiterProfile?.company.name ?? 'Platform Core'}</Td>
                  <Td className="text-2xs text-muted-foreground font-mono">
                    {u.lastLoginAt ? fmtDateTime(u.lastLoginAt) : 'Never'}
                  </Td>
                  <Td>
                    <StatusBadge status={u.status} />
                  </Td>
                  <Td className="text-right">
                    {u.role !== 'SUPER_ADMIN' &&
                      (u.status === 'ACTIVE' ? (
                        <Button
                          size="xs"
                          variant="ghost"
                          className="text-danger hover:text-danger hover:bg-danger-soft"
                          onClick={async () => {
                            if (
                              await confirmDialog({
                                title: 'Suspend User Account',
                                description: `Are you sure you want to suspend ${u.name}? They will be blocked from signing in immediately.`,
                                tone: 'danger',
                                confirmLabel: 'Suspend User',
                              })
                            ) {
                              set.mutate({ id: u.id, status: 'SUSPENDED' });
                            }
                          }}
                        >
                          Suspend
                        </Button>
                      ) : (
                        <Button size="xs" variant="primary" onClick={() => set.mutate({ id: u.id, status: 'ACTIVE' })}>
                          {u.status === 'PENDING' ? 'Approve' : 'Reactivate'}
                        </Button>
                      ))}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}
    </div>
  );
}

export function AdminPlans() {
  const { data, isLoading } = useGet<{
    plans: {
      id: string;
      name: string;
      priceInr: number;
      interval: string;
      maxStudents: number;
      features: string[];
      _count: { subscriptions: number };
    }[];
  }>('/admin/plans');

  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ name: '', priceInr: '', maxStudents: '', interval: 'YEARLY', features: '' });

  const create = useAct(
    () =>
      api.post('/admin/plans', {
        name: f.name,
        priceInr: Number(f.priceInr),
        maxStudents: Number(f.maxStudents),
        interval: f.interval,
        features: f.features.split(',').map((x) => x.trim()).filter(Boolean),
      }),
    {
      success: 'Subscription plan created',
      invalidate: ['/admin/plans'],
      onSuccess: () => setOpen(false),
    }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscription Plans & Platform Revenue"
        description="Institutional tiers, student seat caps, and payment transaction ledger."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Create Plan Tier
          </Button>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {data?.plans.map((p) => (
            <Card key={p.id} className="shadow-card border-border/80 flex flex-col justify-between">
              <CardBody className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="font-bold text-sm text-foreground">{p.name}</div>
                  <Badge tone="accent" className="text-2xs">
                    {p._count.subscriptions} Colleges
                  </Badge>
                </div>
                <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
                  {fmtInr(p.priceInr)}
                  <span className="text-xs font-normal text-muted-foreground"> / {p.interval === 'YEARLY' ? 'year' : 'month'}</span>
                </div>
                <div className="text-2xs text-muted-foreground">
                  Up to <strong>{p.maxStudents.toLocaleString('en-IN')}</strong> enrolled students
                </div>
                <ul className="space-y-1.5 pt-2 border-t border-border/60 text-xs text-muted-foreground">
                  {p.features.map((x) => (
                    <li key={x} className="flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-success shrink-0" />
                      <span>{x}</span>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      <div className="pt-4 space-y-3">
        <h2 className="text-sm font-bold text-foreground">Payment Transaction Ledger</h2>
        <PaymentsLedger />
      </div>

      {open && (
        <Modal open onOpenChange={setOpen} title="Create Subscription Plan Tier" size="md">
          <div className="space-y-3 pt-1 text-xs">
            <Field label="Plan Name">
              <Input
                placeholder="e.g. Enterprise Tier"
                value={f.name}
                onChange={(e) => setF({ ...f, name: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Annual Price (₹)">
                <Input
                  inputMode="numeric"
                  placeholder="e.g. 150000"
                  value={f.priceInr}
                  onChange={(e) => setF({ ...f, priceInr: e.target.value })}
                />
              </Field>
              <Field label="Maximum Student Seats">
                <Input
                  inputMode="numeric"
                  placeholder="e.g. 2500"
                  value={f.maxStudents}
                  onChange={(e) => setF({ ...f, maxStudents: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Billing Interval">
              <Select value={f.interval} onChange={(e) => setF({ ...f, interval: e.target.value })}>
                <option value="YEARLY">Yearly</option>
                <option value="MONTHLY">Monthly</option>
              </Select>
            </Field>
            <Field label="Included Features" hint="Comma separated, e.g. Custom domain, Dedicated account manager">
              <Textarea
                rows={3}
                value={f.features}
                onChange={(e) => setF({ ...f, features: e.target.value })}
                placeholder="Unlimited placement drives, AI resume feedback, CSV exports, Priority support"
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                loading={create.isPending}
                disabled={!f.name || !f.priceInr || !f.maxStudents}
                onClick={() => create.mutate()}
              >
                Create Plan
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function AdminAudit() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const da = useDebounce(action);

  const { data, isLoading, error, refetch } = useGet<
    Paged<{
      id: string;
      action: string;
      entity: string;
      ip?: string;
      createdAt: string;
      actor?: { name: string; role: string };
    }>
  >('/admin/audit-logs', { page, action: da }, { keepPrevious: true });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security & Governance Audit Trail"
        description="Comprehensive immutable record of administrative actions, user state changes, and tenant provisioning."
      />

      <div className="flex items-center gap-2 border-b border-border/70 pb-3">
        <Input
          className="w-72 text-xs"
          placeholder="Filter by action (e.g. college, user, login)..."
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by action"
        />
      </div>

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <TableSkeleton cols={5} />
      ) : !data?.data.length ? (
        <EmptyState title="No audit entries match filter" />
      ) : (
        <div className="space-y-4">
          <Table>
            <thead>
              <tr>
                <Th>Timestamp (UTC)</Th>
                <Th>Authenticated Actor</Th>
                <Th>Security Action</Th>
                <Th>Target Entity</Th>
                <Th>Origin IP</Th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((l) => (
                <tr key={l.id}>
                  <Td className="whitespace-nowrap text-2xs text-muted-foreground font-mono">
                    {fmtDateTime(l.createdAt)}
                  </Td>
                  <Td className="text-xs font-medium text-foreground">
                    {l.actor ? `${l.actor.name} (${titleCase(l.actor.role)})` : 'System Daemon'}
                  </Td>
                  <Td className="font-mono text-xs text-accent">{l.action}</Td>
                  <Td className="text-xs">{l.entity}</Td>
                  <Td className="text-2xs font-mono text-muted-foreground">{l.ip ?? '127.0.0.1'}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}
    </div>
  );
}
