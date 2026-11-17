import { Download, Upload, Check, X, Search, Filter, FileText, ExternalLink, Building2, User, Phone, Mail, Award, AlertCircle, ArrowUpRight } from 'lucide-react';
import { useRef, useState, useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, CardTitle, CardDescription, Skeleton, StatCard, StatusBadge } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/feedback';
import { Input, Select } from '@/components/ui/form';
import { Pagination, Table, TableSkeleton, Td, Th } from '@/components/ui/table';
import { useAct, useGet } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { api, type Paged } from '@/lib/api';
import { fmtDate, fmtDateTime, fmtLpa } from '@/lib/utils';
import { promptDialog } from '@/store/dialog';
import { Link } from 'react-router-dom';

interface Analytics {
  totals: { students: number; placed: number; unplaced: number; optedOut: number };
  placementPercent: number;
  packages: { highestLpa: number; averageLpa: number; medianLpa: number };
  byDepartment: {
    department: string;
    students: number;
    placed: number;
    placementPercent: number;
    avgPackageLpa: number;
    highestPackageLpa: number;
  }[];
  applicationFunnel: { status: string; count: number }[];
  openOpportunities: number;
  upcomingDrives: number;
  actionNeeded: { studentVerifications: number; offCampusLinks: number; recruiterRequests: number };
}

const PIE_COLORS = ['hsl(142 72% 38%)', 'hsl(220 14% 65%)', 'hsl(38 92% 50%)'];

export function TpoHome() {
  const { data, isLoading, error, refetch } = useGet<Analytics>('/analytics/tpo');

  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const a = data;

  return (
    <div className="space-y-6">
      {/* Placement Command Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/70 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              Campus Placement Command Center
            </h1>
            <Badge tone="accent">Active Season</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Live institutional placement intelligence, cohort outcomes, and recruiter activity.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button asChild size="sm" variant="outline">
            <a href={api.url('/tpo/students/export/csv')} download>
              <Download className="h-3.5 w-3.5" />
              Export NIRF / NAAC Data
            </a>
          </Button>
          <Button asChild size="sm" variant="primary">
            <Link to="/tpo/drives">
              Schedule Drive
            </Link>
          </Button>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Placement Conversion Rate"
          value={a ? `${a.placementPercent}%` : undefined}
          hint={a ? `${a.totals.placed} placed of ${a.totals.students - a.totals.optedOut} eligible` : undefined}
          loading={isLoading}
        />
        <StatCard
          label="Highest CTC Offered"
          value={a ? fmtLpa(a.packages.highestLpa) : undefined}
          hint="Top campus offer"
          loading={isLoading}
        />
        <StatCard
          label="Average CTC"
          value={a ? fmtLpa(a.packages.averageLpa) : undefined}
          hint="Across all placed cohorts"
          loading={isLoading}
        />
        <StatCard
          label="Median CTC"
          value={a ? fmtLpa(a.packages.medianLpa) : undefined}
          hint="50th percentile compensation"
          loading={isLoading}
        />
      </div>

      {/* Action Items Alert Banner */}
      {a && (a.actionNeeded.studentVerifications + a.actionNeeded.offCampusLinks + a.actionNeeded.recruiterRequests) > 0 && (
        <div className="rounded-xl border border-warning/40 bg-warning-soft/60 p-4 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-warning" />
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-semibold text-foreground">Action Required:</span>
              {a.actionNeeded.studentVerifications > 0 && (
                <Link to="/tpo/students" className="text-accent hover:underline font-medium">
                  {a.actionNeeded.studentVerifications} student profiles awaiting verification
                </Link>
              )}
              {a.actionNeeded.offCampusLinks > 0 && (
                <Link to="/tpo/off-campus" className="text-accent hover:underline font-medium">
                  {a.actionNeeded.offCampusLinks} off-campus links to review
                </Link>
              )}
              {a.actionNeeded.recruiterRequests > 0 && (
                <Link to="/tpo/opportunities" className="text-accent hover:underline font-medium">
                  {a.actionNeeded.recruiterRequests} recruiter drive requests
                </Link>
              )}
            </div>
          </div>
          <Button asChild size="xs" variant="outline" className="border-warning/40 text-warning hover:bg-warning-soft shrink-0">
            <Link to="/tpo/students">Review Now</Link>
          </Button>
        </div>
      )}

      {/* Analytics Visualizations */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Department Placement Bar Chart */}
        <Card className="lg:col-span-2 shadow-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-sm">Placement Rate by Department</CardTitle>
              <CardDescription className="text-2xs">Percentage of registered eligible students placed</CardDescription>
            </div>
          </CardHeader>
          <CardBody>
            {isLoading ? (
              <Skeleton className="h-64" />
            ) : !a!.byDepartment.length ? (
              <div className="py-16 text-center text-xs text-muted-foreground">
                No department placement records available.
              </div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={a!.byDepartment} margin={{ left: -16, top: 10, bottom: 0, right: 10 }}>
                    <CartesianGrid vertical={false} stroke="hsl(220 14% 90%)" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="department"
                      tick={{ fontSize: 11 }}
                      tickFormatter={(v: string) => (v.length > 14 ? v.slice(0, 13) + '…' : v)}
                    />
                    <YAxis tick={{ fontSize: 11 }} unit="%" domain={[0, 100]} />
                    <Tooltip formatter={(v: number) => [`${v}%`, 'Placed']} />
                    <Bar dataKey="placementPercent" name="Placed %" fill="hsl(226 70% 48%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardBody>
        </Card>

        {/* Cohort Placement Status Donut */}
        <Card className="lg:col-span-1 shadow-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Cohort Distribution</CardTitle>
            <CardDescription className="text-2xs">Total registered student cohort breakdown</CardDescription>
          </CardHeader>
          <CardBody>
            {isLoading ? (
              <Skeleton className="h-64" />
            ) : (
              <>
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Placed', value: a!.totals.placed },
                          { name: 'Unplaced', value: a!.totals.unplaced },
                          { name: 'Opted Out', value: a!.totals.optedOut },
                        ]}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={48}
                        outerRadius={72}
                        paddingAngle={3}
                      >
                        {PIE_COLORS.map((c, idx) => (
                          <Cell key={idx} fill={c} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-3 space-y-2 border-t border-border/60 pt-3 text-xs">
                  {[
                    ['Placed', a!.totals.placed, PIE_COLORS[0]],
                    ['Unplaced (Eligible)', a!.totals.unplaced, PIE_COLORS[1]],
                    ['Opted Out / Higher Ed', a!.totals.optedOut, PIE_COLORS[2]],
                  ].map(([label, val, color]) => (
                    <div key={label as string} className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="h-2 w-2 rounded-full" style={{ background: color as string }} />
                        {label as string}
                      </span>
                      <span className="font-semibold text-foreground tabular-nums">{val as number}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Department Breakdown Table */}
      <Card className="shadow-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">Department Performance Ledger</CardTitle>
            <CardDescription className="text-2xs">Academic branch audit & package distribution</CardDescription>
          </div>
          <Button asChild size="xs" variant="outline">
            <a href={api.url('/tpo/students/export/csv')} download>
              Export Breakdown
            </a>
          </Button>
        </CardHeader>
        <CardBody className="p-0">
          {isLoading ? (
            <TableSkeleton cols={6} />
          ) : !a!.byDepartment.length ? (
            <div className="p-8 text-center text-xs text-muted-foreground">No department data recorded yet.</div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Department</Th>
                  <Th>Registered Students</Th>
                  <Th>Placed</Th>
                  <Th>Placement %</Th>
                  <Th>Average Package</Th>
                  <Th>Highest Package</Th>
                </tr>
              </thead>
              <tbody>
                {a!.byDepartment.map((d) => (
                  <tr key={d.department}>
                    <Td className="font-semibold text-foreground text-xs">{d.department}</Td>
                    <Td className="tabular-nums">{d.students}</Td>
                    <Td className="tabular-nums font-medium text-success">{d.placed}</Td>
                    <Td className="tabular-nums">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                          <div className="h-full bg-accent" style={{ width: `${d.placementPercent}%` }} />
                        </div>
                        <span className="font-semibold text-foreground">{d.placementPercent}%</span>
                      </div>
                    </Td>
                    <Td className="tabular-nums">{fmtLpa(d.avgPackageLpa)}</Td>
                    <Td className="tabular-nums font-semibold text-foreground">{fmtLpa(d.highestPackageLpa)}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </CardBody>
      </Card>
    </div>
  );
}

// ── Student Detail Drawer / Modal ──
interface Stu {
  id: string;
  enrollmentNo: string;
  cgpa: string | null;
  backlogs: number;
  graduationYear: number;
  verification: string;
  placementStatus: string;
  placedCompany?: string;
  placedPackageLpa?: string;
  user: { name: string; email: string };
  department?: { name: string };
  _count: { applications: number; resumes: number };
}

function StudentDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, isLoading } = useGet<{
    student: {
      id: string;
      enrollmentNo: string;
      cgpa: string | null;
      backlogs: number;
      graduationYear: number;
      phone?: string;
      bio?: string;
      linkedinUrl?: string;
      githubUrl?: string;
      placementStatus: string;
      placedCompany?: string;
      placedPackageLpa?: string;
      verification: string;
      user: { name: string; email: string };
      department?: { name: string };
      skills: { skill: { name: string } }[];
      certifications: { id: string; title: string; issuer: string }[];
      resumes: { id: string; label: string; isPrimary: boolean; sizeBytes: number }[];
      applications: {
        id: string;
        status: string;
        appliedAt: string;
        opportunity: { title: string; companyName: string };
      }[];
    };
  }>(`/tpo/students/${id}`);

  const [co, setCo] = useState('');
  const [lpa, setLpa] = useState('');

  const place = useAct(
    (status: string) =>
      api.patch(`/tpo/students/${id}/placement`, {
        placementStatus: status,
        company: co || undefined,
        packageLpa: lpa ? Number(lpa) : undefined,
      }),
    {
      success: 'Student placement outcome recorded',
      invalidate: ['/tpo/students', '/analytics'],
    }
  );

  const s = data?.student;

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={s?.user.name ?? 'Loading Student Profile...'}
      description={s ? `Enrollment: ${s.enrollmentNo} · ${s.department?.name ?? 'General'} · Class of ${s.graduationYear}` : undefined}
      size="lg"
    >
      {!s ? (
        <Skeleton className="h-64" />
      ) : (
        <div className="space-y-5 pt-1 text-xs">
          {/* Top Profile Summary Grid */}
          <div className="grid gap-3 sm:grid-cols-4 rounded-lg border border-border/70 bg-muted/20 p-3.5">
            <div>
              <span className="text-muted-foreground text-2xs uppercase tracking-wider">Email</span>
              <div className="font-semibold text-foreground truncate mt-0.5">{s.user.email}</div>
            </div>
            <div>
              <span className="text-muted-foreground text-2xs uppercase tracking-wider">Contact Phone</span>
              <div className="font-semibold text-foreground mt-0.5">{s.phone ?? 'Not provided'}</div>
            </div>
            <div>
              <span className="text-muted-foreground text-2xs uppercase tracking-wider">Academic Record</span>
              <div className="font-semibold text-foreground mt-0.5">
                CGPA: {s.cgpa ?? '—'} · {s.backlogs} Backlog{s.backlogs === 1 ? '' : 's'}
              </div>
            </div>
            <div>
              <span className="text-muted-foreground text-2xs uppercase tracking-wider">Verification</span>
              <div className="mt-0.5"><StatusBadge status={s.verification} /></div>
            </div>
          </div>

          {s.bio && (
            <div>
              <span className="text-2xs font-semibold text-foreground uppercase tracking-wider">Student Summary</span>
              <p className="mt-1 text-muted-foreground leading-relaxed">{s.bio}</p>
            </div>
          )}

          {/* Skills */}
          {s.skills.length > 0 && (
            <div>
              <span className="text-2xs font-semibold text-foreground uppercase tracking-wider">Verified Skills</span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {s.skills.map((k) => (
                  <Badge key={k.skill.name} tone="accent">
                    {k.skill.name}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Resumes */}
          <div>
            <span className="text-2xs font-semibold text-foreground uppercase tracking-wider">Submitted Resumes</span>
            {s.resumes.length === 0 ? (
              <p className="text-muted-foreground mt-1">No resumes uploaded by student yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2 mt-1.5">
                {s.resumes.map((r) => (
                  <Button key={r.id} asChild size="xs" variant="outline">
                    <a href={api.url(`/resumes/${r.id}/file`)} target="_blank" rel="noopener noreferrer">
                      <FileText className="h-3 w-3" />
                      {r.label}
                      {r.isPrimary && <Badge tone="success" className="ml-1 text-2xs py-0">Primary</Badge>}
                    </a>
                  </Button>
                ))}
              </div>
            )}
          </div>

          {/* Placement Drive Application History */}
          <div>
            <span className="text-2xs font-semibold text-foreground uppercase tracking-wider">
              Applications ({s.applications.length})
            </span>
            {s.applications.length === 0 ? (
              <p className="text-muted-foreground mt-1">No applications submitted yet.</p>
            ) : (
              <div className="mt-1.5 max-h-40 overflow-y-auto rounded-lg border border-border/70 divide-y divide-border/60">
                {s.applications.map((app) => (
                  <div key={app.id} className="flex items-center justify-between p-2.5">
                    <div>
                      <span className="font-semibold text-foreground">{app.opportunity.title}</span>
                      <span className="text-muted-foreground ml-2">· {app.opportunity.companyName}</span>
                    </div>
                    <StatusBadge status={app.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Outcome Management */}
          <div className="rounded-xl border border-border/80 bg-muted/30 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground">Current Placement Status</span>
              <StatusBadge status={s.placementStatus} />
            </div>
            {s.placedCompany && (
              <div className="text-xs text-muted-foreground">
                Placed at <strong className="text-foreground">{s.placedCompany}</strong>
                {s.placedPackageLpa && <> with a package of <strong className="text-foreground">{fmtLpa(s.placedPackageLpa)}</strong></>}
              </div>
            )}
            <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-border/60">
              <div className="space-y-1">
                <label className="text-2xs font-medium text-muted-foreground">Offer Company</label>
                <Input
                  className="w-44 text-xs"
                  placeholder="e.g. Microsoft"
                  value={co}
                  onChange={(e) => setCo(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-2xs font-medium text-muted-foreground">CTC in LPA</label>
                <Input
                  className="w-28 text-xs"
                  placeholder="e.g. 14.5"
                  inputMode="decimal"
                  value={lpa}
                  onChange={(e) => setLpa(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                disabled={!co.trim()}
                loading={place.isPending}
                onClick={() => place.mutate('PLACED')}
              >
                Mark Placed
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => place.mutate('OPTED_OUT')}
              >
                Opted Out
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => place.mutate('UNPLACED')}
              >
                Reset
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ── TPO Students Directory ──
export function TpoStudents() {
  const [detail, setDetail] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [verification, setV] = useState('');
  const [placementStatus, setP] = useState('');
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);

  const dq = useDebounce(q);
  const file = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<{
    created: number;
    skipped: number;
    errors: { row: number; email?: string; message: string }[];
  } | null>(null);

  const { data, isLoading, error, refetch } = useGet<Paged<Stu>>(
    '/tpo/students',
    { q: dq, verification, placementStatus, page },
    { keepPrevious: true }
  );

  const inv = ['/tpo/students', '/analytics'];
  const verify = useAct(
    (v: { id: string; verification: string }) =>
      api.patch(`/tpo/students/${v.id}/verify`, { verification: v.verification }),
    { success: 'Student verification updated', invalidate: inv }
  );

  const bulk = useAct(
    () => api.post('/tpo/students/verify-bulk', { ids: sel }),
    {
      success: `Verified ${sel.length} students`,
      invalidate: inv,
      onSuccess: () => setSel([]),
    }
  );

  const imp = useAct(
    (f: File) => {
      const fd = new FormData();
      fd.append('file', f);
      return api.upload<NonNullable<typeof report>>('/tpo/students/import', fd);
    },
    { invalidate: inv, onSuccess: setReport }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Cohort Directory"
        description="Verify student profiles, batch import cohorts via CSV, and record placement outcomes."
        actions={
          <div className="flex items-center gap-2">
            <input
              ref={file}
              hidden
              type="file"
              accept=".csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (f) imp.mutate(f);
              }}
            />
            <Button variant="outline" size="sm" asChild>
              <a href={api.url('/tpo/students/export/csv')}>
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </a>
            </Button>
            <Button size="sm" onClick={() => file.current?.click()} loading={imp.isPending}>
              <Upload className="h-3.5 w-3.5" />
              Import Cohort CSV
            </Button>
          </div>
        }
      />

      {/* Filter and Bulk Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-8 text-xs"
              placeholder="Search name, enrollment no, email..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              aria-label="Search students"
            />
          </div>

          <Select
            className="w-40 text-xs"
            value={verification}
            onChange={(e) => {
              setV(e.target.value);
              setPage(1);
            }}
            aria-label="Verification"
          >
            <option value="">All Verification</option>
            <option value="PENDING">Pending Verification</option>
            <option value="VERIFIED">Verified</option>
            <option value="REJECTED">Rejected</option>
          </Select>

          <Select
            className="w-40 text-xs"
            value={placementStatus}
            onChange={(e) => {
              setP(e.target.value);
              setPage(1);
            }}
            aria-label="Placement Status"
          >
            <option value="">All Outcomes</option>
            <option value="PLACED">Placed</option>
            <option value="UNPLACED">Unplaced</option>
            <option value="OPTED_OUT">Opted Out</option>
          </Select>
        </div>

        {sel.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-foreground">{sel.length} selected</span>
            <Button size="sm" variant="primary" onClick={() => bulk.mutate()} loading={bulk.isPending}>
              Verify Selected ({sel.length})
            </Button>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <TableSkeleton cols={8} />
      ) : !data?.data.length ? (
        <EmptyState
          title="No students match criteria"
          description="Import a CSV cohort or ask students to register using your college code."
          action={
            <Button onClick={() => file.current?.click()} loading={imp.isPending}>
              Import Cohort CSV
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <Table>
            <thead>
              <tr>
                <Th className="w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all"
                    checked={sel.length === data.data.length && data.data.length > 0}
                    onChange={(e) =>
                      setSel(e.target.checked ? data.data.map((s) => s.id) : [])
                    }
                  />
                </Th>
                <Th>Student Name & Email</Th>
                <Th>Department</Th>
                <Th>CGPA & Backlogs</Th>
                <Th>Applications</Th>
                <Th>Verification</Th>
                <Th>Placement Outcome</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.data.map((s) => (
                <tr key={s.id} className="hover:bg-muted/30 transition-colors">
                  <Td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${s.user.name}`}
                      checked={sel.includes(s.id)}
                      onChange={(e) =>
                        setSel(e.target.checked ? [...sel, s.id] : sel.filter((x) => x !== s.id))
                      }
                    />
                  </Td>
                  <Td>
                    <button
                      type="button"
                      className="text-left font-semibold text-foreground text-xs hover:text-accent transition-colors"
                      onClick={() => setDetail(s.id)}
                    >
                      {s.user.name}
                    </button>
                    <div className="text-2xs text-muted-foreground">
                      {s.enrollmentNo} · {s.user.email}
                    </div>
                  </Td>
                  <Td className="text-xs">{s.department?.name ?? '—'}</Td>
                  <Td className="text-xs tabular-nums">
                    <span className="font-semibold text-foreground">{s.cgpa ?? '—'}</span>
                    {s.backlogs > 0 ? (
                      <span className="ml-1 text-2xs text-danger font-medium font-mono">({s.backlogs} B)</span>
                    ) : (
                      <span className="ml-1 text-2xs text-success">Clear</span>
                    )}
                  </Td>
                  <Td className="tabular-nums text-xs">{s._count.applications}</Td>
                  <Td>
                    <StatusBadge status={s.verification} />
                  </Td>
                  <Td>
                    <div className="space-y-0.5">
                      <StatusBadge status={s.placementStatus} />
                      {s.placedCompany && (
                        <div className="text-2xs text-muted-foreground truncate max-w-[140px]">
                          {s.placedCompany} {s.placedPackageLpa ? `· ${fmtLpa(s.placedPackageLpa)}` : ''}
                        </div>
                      )}
                    </div>
                  </Td>
                  <Td className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button size="xs" variant="outline" onClick={() => setDetail(s.id)}>
                        Details
                      </Button>
                      {s.verification !== 'VERIFIED' && (
                        <Button
                          size="xs"
                          variant="primary"
                          onClick={() => verify.mutate({ id: s.id, verification: 'VERIFIED' })}
                        >
                          Verify
                        </Button>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}

      {detail && <StudentDetail id={detail} onClose={() => setDetail(null)} />}

      {report && (
        <Modal open onOpenChange={() => setReport(null)} title="Cohort Import Summary" size="md">
          <div className="space-y-3 pt-1 text-xs">
            <p>
              Successfully created <b>{report.created}</b> students. Skipped <b>{report.skipped}</b> existing records.
            </p>
            {report.errors.length > 0 && (
              <div className="max-h-60 overflow-y-auto rounded-lg border border-danger/30 bg-danger-soft/30 p-2.5 divide-y divide-danger/20">
                {report.errors.map((e, i) => (
                  <div key={i} className="py-1 first:pt-0 last:pb-0 text-danger">
                    Row {e.row} {e.email ? `(${e.email})` : ''}: {e.message}
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end pt-2 border-t border-border/60">
              <Button onClick={() => setReport(null)}>Done</Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

// ── TPO Off-Campus Review ──
export function TpoOffCampus() {
  const { data, isLoading } = useGet<{
    pendingLinks: {
      id: string;
      title: string;
      companyName: string;
      applyUrl: string;
      submittedBy?: { user: { name: string } };
    }[];
    reported: {
      id: string;
      status: string;
      offerLpa?: string;
      opportunity: { title: string; companyName: string };
      student: { id: string; placementStatus: string; user: { name: string } };
    }[];
  }>('/tpo/off-campus/reported');

  const verify = useAct(
    (v: { id: string; approve: boolean }) => api.patch(`/opportunities/${v.id}/verify`, { approve: v.approve }),
    { success: 'Verification recorded', invalidate: ['/tpo/off-campus', '/opportunities', '/analytics'] }
  );

  const confirm_ = useAct(
    (v: { id: string; company: string; lpa?: string }) =>
      api.patch(`/tpo/students/${v.id}/placement`, {
        placementStatus: 'PLACED',
        company: v.company,
        packageLpa: v.lpa ? Number(v.lpa) : undefined,
      }),
    { success: 'Placement outcome confirmed', invalidate: ['/tpo', '/analytics'] }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Off-Campus & Self-Reported Placements"
        description="Verify off-campus links shared by students and officially confirm student-reported offers."
      />

      <div className="space-y-3">
        <h2 className="text-sm font-bold text-foreground">Opportunities Awaiting Approval</h2>
        {isLoading ? (
          <Skeleton className="h-24" />
        ) : !data?.pendingLinks.length ? (
          <EmptyState title="No links awaiting verification" description="Links shared by students will appear here for review." />
        ) : (
          <div className="space-y-2">
            {data.pendingLinks.map((o) => (
              <Card key={o.id} className="shadow-card">
                <CardBody className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div>
                    <div className="font-semibold text-xs text-foreground">
                      {o.title} · {o.companyName}
                    </div>
                    <a
                      className="text-xs text-accent hover:underline flex items-center gap-1 mt-0.5"
                      href={o.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {o.applyUrl} <ExternalLink className="h-3 w-3" />
                    </a>
                    <div className="text-2xs text-muted-foreground mt-0.5">
                      Submitted by {o.submittedBy?.user.name ?? 'Student'}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="primary" onClick={() => verify.mutate({ id: o.id, approve: true })}>
                      Approve Link
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => verify.mutate({ id: o.id, approve: false })}>
                      Decline
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3 pt-4 border-t border-border/70">
        <h2 className="text-sm font-bold text-foreground">Reported Placements & Offers</h2>
        {!data?.reported.length ? (
          <EmptyState title="No reported placement outcomes" description="When students self-report off-campus offers, they show up here." />
        ) : (
          <Table>
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Company & Role</Th>
                <Th>Reported Status</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.reported.map((r) => (
                <tr key={r.id}>
                  <Td className="font-semibold text-foreground text-xs">{r.student.user.name}</Td>
                  <Td className="text-xs">
                    {r.opportunity.companyName} · {r.opportunity.title}
                  </Td>
                  <Td>
                    <StatusBadge status={r.status} />
                  </Td>
                  <Td className="text-right">
                    {r.student.placementStatus === 'PLACED' ? (
                      <Badge tone="success">Confirmed & Recorded</Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={async () => {
                          const l = await promptDialog({
                            title: 'Confirm Student Placement',
                            description: `Officially record placement for ${r.student.user.name} at ${r.opportunity.companyName}.`,
                            label: 'Package in LPA (optional)',
                            placeholder: 'e.g. 12.5',
                            confirmLabel: 'Confirm Placement',
                          });
                          if (l !== null) {
                            confirm_.mutate({
                              id: r.student.id,
                              company: r.opportunity.companyName,
                              lpa: l || undefined,
                            });
                          }
                        }}
                      >
                        Confirm Placement
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </div>
    </div>
  );
}

// ── TPO Companies Directory ──
export function TpoCompanies() {
  const { data, isLoading } = useGet<{
    companies: {
      id: string;
      name: string;
      industry?: string;
      website?: string;
      verification: string;
      _count: { opportunities: number };
      recruiters: { designation?: string; user: { name: string; email: string; status: string } }[];
    }[];
  }>('/tpo/companies');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Corporate Partners & Recruiters"
        description="Companies and hiring managers that have engaged with your campus drives."
      />

      {isLoading ? (
        <TableSkeleton cols={5} />
      ) : !data?.companies.length ? (
        <EmptyState
          title="No companies registered yet"
          description="Corporate profiles appear once recruiters post an on-campus drive."
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Company Name</Th>
              <Th>Industry</Th>
              <Th>Recruiters & Contacts</Th>
              <Th>Active Drives</Th>
              <Th>Verification</Th>
            </tr>
          </thead>
          <tbody>
            {data.companies.map((c) => (
              <tr key={c.id}>
                <Td>
                  <div className="font-semibold text-foreground text-xs">{c.name}</div>
                  {c.website && (
                    <a
                      href={c.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-2xs text-accent hover:underline flex items-center gap-1 mt-0.5"
                    >
                      {c.website} <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </Td>
                <Td className="text-xs">{c.industry ?? 'General Technology'}</Td>
                <Td>
                  <div className="space-y-1">
                    {c.recruiters.map((r) => (
                      <div key={r.user.email} className="text-2xs">
                        <span className="font-medium text-foreground">{r.user.name}</span>
                        {r.designation && <span className="text-muted-foreground"> ({r.designation})</span>}
                        <span className="text-muted-foreground/80 block">{r.user.email}</span>
                      </div>
                    ))}
                  </div>
                </Td>
                <Td className="tabular-nums font-semibold text-xs">{c._count.opportunities}</Td>
                <Td>
                  <StatusBadge status={c.verification} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}

// ── TPO Alumni Verification ──
export function TpoAlumni() {
  const { data, isLoading } = useGet<{
    alumni: {
      id: string;
      graduationYear: number;
      currentCompany?: string;
      designation?: string;
      verification: string;
      user: { name: string; email: string };
    }[];
  }>('/tpo/alumni');

  const v = useAct(
    (x: { id: string; approve: boolean }) => api.patch(`/tpo/alumni/${x.id}/verify`, { approve: x.approve }),
    { success: 'Alumni status updated', invalidate: ['/tpo/alumni'] }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alumni Network Verification"
        description="Verify alumni credentials before they appear as mentors to current students."
      />

      {isLoading ? (
        <TableSkeleton cols={5} />
      ) : !data?.alumni.length ? (
        <EmptyState
          title="No alumni registered yet"
          description="Alumni can register using your college code to mentor current students."
        />
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Alumni Member</Th>
              <Th>Designation & Company</Th>
              <Th>Graduating Class</Th>
              <Th>Verification</Th>
              <Th />
            </tr>
          </thead>
          <tbody>
            {data.alumni.map((a) => (
              <tr key={a.id}>
                <Td>
                  <div className="font-semibold text-foreground text-xs">{a.user.name}</div>
                  <div className="text-2xs text-muted-foreground">{a.user.email}</div>
                </Td>
                <Td className="text-xs">
                  {a.designation ?? 'Professional'}
                  {a.currentCompany ? ` · ${a.currentCompany}` : ''}
                </Td>
                <Td className="text-xs tabular-nums font-mono">{a.graduationYear}</Td>
                <Td>
                  <StatusBadge status={a.verification} />
                </Td>
                <Td className="text-right">
                  {a.verification === 'PENDING' && (
                    <div className="flex justify-end gap-1.5">
                      <Button size="xs" variant="primary" onClick={() => v.mutate({ id: a.id, approve: true })}>
                        Verify
                      </Button>
                      <Button size="xs" variant="outline" onClick={() => v.mutate({ id: a.id, approve: false })}>
                        Decline
                      </Button>
                    </div>
                  )}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
