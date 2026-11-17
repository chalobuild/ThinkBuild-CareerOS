import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Users, Search, Download, Calendar, Video, FileText, Check, X, ExternalLink, ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, Skeleton, StatusBadge } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Pagination, Table, TableSkeleton, Td, Th } from '@/components/ui/table';
import { useAct, useGet } from '@/hooks/useApi';
import { handleFormError } from '@/hooks/useFormError';
import { api, type Paged } from '@/lib/api';
import { fmtDate, fmtDateTime, fmtPay as pay, titleCase } from '@/lib/utils';
import { confirmDialog } from '@/store/dialog';
import { useAuth } from '@/store/auth';
import type { Opp } from '@/dashboards/student/StudentOpportunities';

const optNum = (min: number, max: number) =>
  z.preprocess((v) => (v === '' || v == null || Number.isNaN(v) ? undefined : Number(v)), z.number().min(min).max(max).optional());

const schema = z.object({
  type: z.enum(['JOB', 'INTERNSHIP']),
  mode: z.enum(['ON_CAMPUS', 'OFF_CAMPUS']),
  title: z.string().min(3, 'Enter a title'),
  companyName: z.string().optional(),
  description: z.string().min(20, 'Add at least 20 characters'),
  location: z.string().optional(),
  workMode: z.enum(['ONSITE', 'REMOTE', 'HYBRID']),
  ctcMinLpa: optNum(0, 1000),
  ctcMaxLpa: optNum(0, 1000),
  stipendMonthly: optNum(0, 10_000_000),
  applyUrl: z.string().url('Enter the full link').optional().or(z.literal('')),
  deadline: z.string().optional(),
  skills: z.string().optional(),
  minCgpa: optNum(0, 10),
  maxBacklogs: optNum(0, 30),
  gradYears: z.string().optional(),
  deptIds: z.array(z.string()).optional(),
  colleges: z.array(z.string()).optional(),
});

type FormVals = z.infer<typeof schema>;

export function OpportunityFormPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isTpo = user?.role === 'TPO';
  const colleges = useGet<{ colleges: { id: string; name: string }[] }>('/colleges', undefined, { enabled: !isTpo });
  const depts = useGet<{ departments: { id: string; name: string }[] }>(isTpo ? '/colleges/me/departments' : '');

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormVals>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: 'JOB',
      mode: 'ON_CAMPUS',
      workMode: 'ONSITE',
      colleges: [],
      deptIds: [],
    },
  });

  const type = watch('type');
  const mode = watch('mode');

  const save = useAct(
    (vals: FormVals) => {
      const payload = {
        ...vals,
        deadline: vals.deadline ? new Date(vals.deadline).toISOString() : undefined,
        skillsRequired: vals.skills ? vals.skills.split(',').map((s) => s.trim()).filter(Boolean) : [],
        targetGradYears: vals.gradYears ? vals.gradYears.split(',').map((y) => Number(y.trim())).filter(Boolean) : [],
        applyUrl: vals.applyUrl || undefined,
        location: vals.location || undefined,
        companyName: vals.companyName || undefined,
      };
      return api.post('/opportunities', payload);
    },
    {
      success: 'Opportunity published successfully',
      invalidate: ['/opportunities', '/analytics'],
      onSuccess: () => navigate(isTpo ? '/tpo/opportunities' : '/recruiter/opportunities'),
    }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Create New Opportunity"
        description="Publish an on-campus placement drive or full-time / internship opening."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to={isTpo ? '/tpo/opportunities' : '/recruiter/opportunities'}>
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </Link>
          </Button>
        }
      />

      <Card className="max-w-3xl shadow-card">
        <CardBody className="p-6">
          <form
            className="space-y-4"
            onSubmit={handleSubmit(async (v) => {
              try {
                await save.mutateAsync(v);
              } catch (e) {
                handleFormError(e, setError);
              }
            })}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Role Title" error={errors.title?.message}>
                <Input placeholder="e.g. Software Engineer" {...register('title')} />
              </Field>
              {isTpo && (
                <Field label="Company Name" error={errors.companyName?.message}>
                  <Input placeholder="e.g. Microsoft" {...register('companyName')} />
                </Field>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Position Type">
                <Select {...register('type')}>
                  <option value="JOB">Full-Time Job</option>
                  <option value="INTERNSHIP">Internship</option>
                </Select>
              </Field>
              <Field label="Drive Mode">
                <Select {...register('mode')}>
                  <option value="ON_CAMPUS">On-Campus Drive</option>
                  <option value="OFF_CAMPUS">Off-Campus Role</option>
                </Select>
              </Field>
              <Field label="Work Mode">
                <Select {...register('workMode')}>
                  <option value="ONSITE">On-Site</option>
                  <option value="HYBRID">Hybrid</option>
                  <option value="REMOTE">Remote</option>
                </Select>
              </Field>
            </div>

            <Field label="Location" error={errors.location?.message}>
              <Input placeholder="e.g. Bengaluru / Hyderabad" {...register('location')} />
            </Field>

            <Field label="Detailed Description & Responsibilities" error={errors.description?.message}>
              <Textarea rows={5} placeholder="Describe the team, tech stack, and responsibilities..." {...register('description')} />
            </Field>

            {type === 'JOB' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Minimum CTC (LPA)" error={errors.ctcMinLpa?.message}>
                  <Input placeholder="e.g. 10" inputMode="decimal" {...register('ctcMinLpa')} />
                </Field>
                <Field label="Maximum CTC (LPA)" error={errors.ctcMaxLpa?.message}>
                  <Input placeholder="e.g. 18" inputMode="decimal" {...register('ctcMaxLpa')} />
                </Field>
              </div>
            ) : (
              <Field label="Monthly Stipend (₹)" error={errors.stipendMonthly?.message}>
                <Input placeholder="e.g. 40000" inputMode="numeric" {...register('stipendMonthly')} />
              </Field>
            )}

            {mode === 'OFF_CAMPUS' && (
              <Field label="External Application URL" error={errors.applyUrl?.message}>
                <Input placeholder="https://careers.company.com/..." {...register('applyUrl')} />
              </Field>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Application Deadline" error={errors.deadline?.message}>
                <Input type="datetime-local" {...register('deadline')} />
              </Field>
              <Field label="Required Skills" hint="Comma separated, e.g. React, Node.js, SQL" error={errors.skills?.message}>
                <Input placeholder="React, Node.js, TypeScript" {...register('skills')} />
              </Field>
            </div>

            <div className="border-t border-border/70 pt-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">
                Eligibility Rules & Criteria
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Minimum CGPA" error={errors.minCgpa?.message}>
                  <Input placeholder="e.g. 7.0" inputMode="decimal" {...register('minCgpa')} />
                </Field>
                <Field label="Maximum Backlogs Allowed" error={errors.maxBacklogs?.message}>
                  <Input placeholder="e.g. 0" inputMode="numeric" {...register('maxBacklogs')} />
                </Field>
                <Field label="Graduation Batches" hint="e.g. 2025, 2026" error={errors.gradYears?.message}>
                  <Input placeholder="2025, 2026" {...register('gradYears')} />
                </Field>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-border/70">
              <Button type="button" variant="secondary" onClick={() => navigate(-1)}>
                Cancel
              </Button>
              <Button type="submit" loading={isSubmitting}>
                Publish Opportunity
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}

function EditModal({ o, onClose }: { o: Opp; onClose: () => void }) {
  const [f, setF] = useState({
    title: o.title,
    description: o.description,
    location: o.location ?? '',
    deadline: o.deadline ? o.deadline.slice(0, 16) : '',
  });

  const save = useAct(
    () =>
      api.patch(`/opportunities/${o.id}`, {
        ...f,
        deadline: f.deadline ? new Date(f.deadline).toISOString() : undefined,
      }),
    {
      success: 'Opportunity updated successfully',
      invalidate: ['/opportunities'],
      onSuccess: onClose,
    }
  );

  return (
    <Modal open onOpenChange={(op) => !op && onClose()} title={`Edit ${o.title}`} size="md">
      <div className="space-y-3 pt-1">
        <Field label="Title">
          <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        </Field>
        <Field label="Location">
          <Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />
        </Field>
        <Field label="Deadline">
          <Input type="datetime-local" value={f.deadline} onChange={(e) => setF({ ...f, deadline: e.target.value })} />
        </Field>
        <Field label="Description">
          <Textarea rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={save.isPending} onClick={() => save.mutate()}>
            Save Changes
          </Button>
        </div>
      </div>
    </Modal>
  );
}

export function OpportunityListPage() {
  const { user } = useAuth();
  const isTpo = user?.role === 'TPO';
  const base = isTpo ? '/tpo' : '/recruiter';
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [editing, setEditing] = useState<Opp | null>(null);

  const { data, isLoading, error, refetch } = useGet<Paged<Opp & { targets?: { approval: string }[] }>>(
    '/opportunities',
    { page, status },
    { keepPrevious: true }
  );

  const close = useAct((id: string) => api.post(`/opportunities/${id}/close`), {
    success: 'Opportunity closed',
    invalidate: ['/opportunities'],
  });

  const respond = useAct(
    (v: { id: string; approve: boolean }) => api.patch(`/opportunities/${v.id}/targets/respond`, { approve: v.approve }),
    { success: 'Drive response recorded', invalidate: ['/opportunities', '/analytics'] }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={isTpo ? 'Campus Placement Opportunities' : 'Recruitment Drives & Postings'}
        description={
          isTpo
            ? 'Manage on-campus placement drives and approve corporate hiring requests.'
            : 'Track active candidate postings and hiring requests across campuses.'
        }
        actions={
          <Button asChild size="sm">
            <Link to={`${base}/opportunities/new`}>
              <Plus className="h-3.5 w-3.5" />
              New Opportunity
            </Link>
          </Button>
        }
      />

      <div className="flex items-center gap-3 border-b border-border/70 pb-3">
        <Select
          className="w-48 text-xs"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by Status"
        >
          <option value="">All Statuses</option>
          {['PUBLISHED', 'DRAFT', 'CLOSED', 'PENDING_VERIFICATION', 'REJECTED'].map((s) => (
            <option key={s} value={s}>
              {titleCase(s)}
            </option>
          ))}
        </Select>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <TableSkeleton cols={7} />
      ) : !data?.data.length ? (
        <EmptyState
          title="No opportunities found"
          description="Create your first placement opportunity to start receiving student applications."
          action={
            <Button asChild>
              <Link to={`${base}/opportunities/new`}>Create Opportunity</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <Table>
            <thead>
              <tr>
                <Th>Position & Company</Th>
                <Th>Drive Mode</Th>
                <Th>Compensation</Th>
                <Th>Deadline</Th>
                <Th>Applicants</Th>
                <Th>Status</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.data.map((o) => {
                const pending = isTpo && o.targets?.[0]?.approval === 'PENDING';
                return (
                  <tr key={o.id}>
                    <Td>
                      <div className="font-semibold text-foreground text-xs">{o.title}</div>
                      <div className="text-2xs text-muted-foreground">{o.companyName}</div>
                    </Td>
                    <Td>
                      <Badge tone={o.mode === 'ON_CAMPUS' ? 'accent' : 'neutral'}>
                        {o.mode === 'ON_CAMPUS' ? 'On-Campus Drive' : 'Off-Campus Link'}
                      </Badge>
                    </Td>
                    <Td className="text-xs font-medium text-foreground">{pay(o)}</Td>
                    <Td className="text-xs text-muted-foreground">{fmtDate(o.deadline)}</Td>
                    <Td className="tabular-nums text-xs font-semibold">{o._count?.applications ?? 0}</Td>
                    <Td>
                      {pending ? (
                        <Badge tone="warning">Pending Campus Approval</Badge>
                      ) : (
                        <StatusBadge status={o.status} />
                      )}
                    </Td>
                    <Td className="text-right">
                      {pending ? (
                        <div className="flex justify-end gap-1.5">
                          <Button size="xs" variant="primary" onClick={() => respond.mutate({ id: o.id, approve: true })}>
                            Approve
                          </Button>
                          <Button size="xs" variant="outline" onClick={() => respond.mutate({ id: o.id, approve: false })}>
                            Decline
                          </Button>
                        </div>
                      ) : (
                        <div className="flex justify-end items-center gap-1.5">
                          {o.mode === 'ON_CAMPUS' && (
                            <Button asChild size="xs" variant="outline">
                              <Link to={`${base}/opportunities/${o.id}/applicants`}>
                                <Users className="h-3 w-3" />
                                Applicants ({o._count?.applications ?? 0})
                              </Link>
                            </Button>
                          )}
                          {o.status !== 'CLOSED' && (
                            <Button size="xs" variant="ghost" onClick={() => setEditing(o)}>
                              Edit
                            </Button>
                          )}
                          {o.status === 'PUBLISHED' && (
                            <Button
                              size="xs"
                              variant="ghost"
                              className="text-danger hover:text-danger hover:bg-danger-soft"
                              onClick={async () => {
                                const ok = await confirmDialog({
                                  title: 'Close Opportunity',
                                  description: 'Are you sure you want to close this posting? Students will no longer be able to submit applications.',
                                  confirmLabel: 'Close Posting',
                                  tone: 'warning',
                                });
                                if (ok) close.mutate(o.id);
                              }}
                            >
                              Close
                            </Button>
                          )}
                        </div>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}

      {editing && <EditModal o={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

// ── Enterprise Applicants Workspace (ATS Pipeline) ──
interface Applicant {
  id: string;
  status: string;
  appliedAt: string;
  coverNote?: string;
  resume?: { id: string; fileName: string };
  student: {
    id: string;
    enrollmentNo: string;
    cgpa: string | null;
    backlogs: number;
    graduationYear: number;
    phone?: string;
    department?: { name: string };
    user: { name: string; email: string };
    college: { name: string };
    skills: { skill: { name: string } }[];
  };
  interviews: { id: string; round: string; scheduledAt: string; link?: string }[];
}

export function ApplicantsPage() {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [skill, setSkill] = useState('');
  const [minCgpa, setMin] = useState('');
  const [sel, setSel] = useState<string[]>([]);

  const [sched, setSched] = useState<Applicant | null>(null);
  const [round, setRound] = useState('Round 1 - Technical Assessment');
  const [when, setWhen] = useState('');
  const [link, setLink] = useState('');

  const [offer, setOffer] = useState<Applicant | null>(null);
  const [lpa, setLpa] = useState('');

  const [candidateDrawer, setCandidateDrawer] = useState<Applicant | null>(null);

  const { data, isLoading, error, refetch } = useGet<Paged<Applicant>>(
    `/opportunities/${id}/applications`,
    { page, status, skill, minCgpa },
    { keepPrevious: true }
  );

  const inv = ['/opportunities', '/analytics', '/students'];

  const setSt = useAct(
    (v: { id: string; status: string; offerLpa?: number }) =>
      api.patch(`/applications/${v.id}/status`, { status: v.status, offerLpa: v.offerLpa }),
    { success: 'Applicant status updated', invalidate: inv, onSuccess: () => setOffer(null) }
  );

  const bulk = useAct(
    (s: string) => api.post<{ updated: number }>('/applications/bulk-status', { ids: sel, status: s }),
    { success: 'Batch status updated successfully', invalidate: inv, onSuccess: () => setSel([]) }
  );

  const interview = useAct(
    () =>
      api.post(`/applications/${sched!.id}/interviews`, {
        round,
        scheduledAt: new Date(when).toISOString(),
        link: link || undefined,
      }),
    {
      success: 'Interview round scheduled & candidate notified',
      invalidate: inv,
      onSuccess: () => setSched(null),
    }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Candidate Pipeline & ATS"
        description="Review applicants, schedule interview rounds, and manage recruitment decisions."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to=".." relative="path">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Postings
            </Link>
          </Button>
        }
      />

      {/* Filter and Bulk Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <Select
            className="w-44 text-xs"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by Status"
          >
            <option value="">All Pipeline Stages</option>
            {['APPLIED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'SELECTED', 'REJECTED'].map((s) => (
              <option key={s} value={s}>
                {titleCase(s)}
              </option>
            ))}
          </Select>

          <Input
            className="w-40 text-xs"
            placeholder="Skill (e.g. React)"
            value={skill}
            onChange={(e) => {
              setSkill(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by skill"
          />

          <Input
            className="w-32 text-xs"
            placeholder="Min CGPA"
            inputMode="decimal"
            value={minCgpa}
            onChange={(e) => {
              setMin(e.target.value);
              setPage(1);
            }}
            aria-label="Minimum CGPA"
          />
        </div>

        {sel.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-foreground">{sel.length} candidates selected</span>
            <Button size="xs" variant="primary" onClick={() => bulk.mutate('SHORTLISTED')}>
              Shortlist Selected
            </Button>
            <Button size="xs" variant="outline" onClick={() => bulk.mutate('REJECTED')}>
              Reject Selected
            </Button>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <TableSkeleton cols={6} />
      ) : !data?.data.length ? (
        <EmptyState
          title="No candidates match filters"
          description="Candidates who apply to this opportunity will appear in this ATS pipeline."
        />
      ) : (
        <div className="space-y-4">
          <Table>
            <thead>
              <tr>
                <Th className="w-10">
                  <input
                    type="checkbox"
                    aria-label="Select all candidates"
                    checked={sel.length === data.data.length && data.data.length > 0}
                    onChange={(e) =>
                      setSel(e.target.checked ? data.data.map((a) => a.id) : [])
                    }
                  />
                </Th>
                <Th>Candidate & Institution</Th>
                <Th>Academic Standing</Th>
                <Th>Verified Skills</Th>
                <Th>Pipeline Stage</Th>
                <Th>Stage Transition</Th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((a) => (
                <tr key={a.id} className="hover:bg-muted/30 transition-colors">
                  <Td>
                    <input
                      type="checkbox"
                      aria-label={`Select ${a.student.user.name}`}
                      checked={sel.includes(a.id)}
                      onChange={(e) =>
                        setSel(e.target.checked ? [...sel, a.id] : sel.filter((x) => x !== a.id))
                      }
                    />
                  </Td>
                  <Td>
                    <button
                      type="button"
                      onClick={() => setCandidateDrawer(a)}
                      className="text-left font-semibold text-foreground text-xs hover:text-accent transition-colors"
                    >
                      {a.student.user.name}
                    </button>
                    <div className="text-2xs text-muted-foreground">
                      {a.student.college.name} · {a.student.department?.name ?? 'General'}
                    </div>
                    {a.resume && (
                      <a
                        className="text-2xs text-accent hover:underline flex items-center gap-1 mt-0.5"
                        href={api.url(`/resumes/${a.resume.id}/file`)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <FileText className="h-3 w-3" />
                        Download Resume
                      </a>
                    )}
                  </Td>
                  <Td className="text-xs tabular-nums">
                    <span className="font-semibold text-foreground">CGPA {a.student.cgpa ?? '—'}</span>
                    <div className="text-2xs text-muted-foreground">
                      {a.student.backlogs > 0 ? (
                        <span className="text-danger font-medium">{a.student.backlogs} Backlogs</span>
                      ) : (
                        <span className="text-success font-medium">0 Backlogs</span>
                      )}{' '}
                      · Class of {a.student.graduationYear}
                    </div>
                  </Td>
                  <Td>
                    <div className="flex max-w-[220px] flex-wrap gap-1">
                      {a.student.skills.slice(0, 4).map((s) => (
                        <Badge key={s.skill.name} tone="neutral" className="text-2xs">
                          {s.skill.name}
                        </Badge>
                      ))}
                      {a.student.skills.length > 4 && (
                        <span className="text-2xs text-muted-foreground">+{a.student.skills.length - 4}</span>
                      )}
                    </div>
                  </Td>
                  <Td>
                    <StatusBadge status={a.status} />
                    {a.interviews.length > 0 && (
                      <div className="text-2xs text-accent mt-1 flex items-center gap-1 font-medium">
                        <Calendar className="h-3 w-3" />
                        <span>{a.interviews[0].round}</span>
                      </div>
                    )}
                  </Td>
                  <Td className="text-right">
                    <Select
                      className="h-8 w-44 text-xs"
                      value=""
                      aria-label="Transition Stage"
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === 'INTERVIEW') setSched(a);
                        else if (v === 'SELECTED') setOffer(a);
                        else if (v) setSt.mutate({ id: a.id, status: v });
                      }}
                    >
                      <option value="" disabled>
                        Move Candidate...
                      </option>
                      <option value="UNDER_REVIEW">Move to Screening</option>
                      <option value="SHORTLISTED">Shortlist for Rounds</option>
                      <option value="INTERVIEW">Schedule Interview</option>
                      <option value="OFFERED">Extend Job Offer</option>
                      <option value="SELECTED">Mark Final Selected</option>
                      <option value="REJECTED">Reject / Archive</option>
                    </Select>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}

      {/* Candidate Profile Drawer */}
      {candidateDrawer && (
        <Modal
          open
          onOpenChange={(o) => !o && setCandidateDrawer(null)}
          title={candidateDrawer.student.user.name}
          description={`Application for this opportunity · Applied on ${fmtDate(candidateDrawer.appliedAt)}`}
          size="lg"
        >
          <div className="space-y-4 pt-1 text-xs">
            <div className="grid gap-3 sm:grid-cols-3 rounded-lg border border-border/70 bg-muted/20 p-3.5">
              <div>
                <span className="text-muted-foreground text-2xs uppercase">College</span>
                <div className="font-semibold text-foreground mt-0.5">{candidateDrawer.student.college.name}</div>
              </div>
              <div>
                <span className="text-muted-foreground text-2xs uppercase">Department</span>
                <div className="font-semibold text-foreground mt-0.5">
                  {candidateDrawer.student.department?.name ?? 'General'}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground text-2xs uppercase">CGPA & Standing</span>
                <div className="font-semibold text-foreground mt-0.5">
                  {candidateDrawer.student.cgpa ?? '—'} CGPA · {candidateDrawer.student.backlogs} Backlogs
                </div>
              </div>
            </div>

            {candidateDrawer.coverNote && (
              <div>
                <span className="text-2xs font-semibold text-foreground uppercase tracking-wider">Candidate Cover Note</span>
                <p className="mt-1 p-3 rounded-lg border border-border/60 bg-card text-muted-foreground leading-relaxed">
                  {candidateDrawer.coverNote}
                </p>
              </div>
            )}

            <div>
              <span className="text-2xs font-semibold text-foreground uppercase tracking-wider">Verified Skills</span>
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {candidateDrawer.student.skills.map((s) => (
                  <Badge key={s.skill.name} tone="accent">
                    {s.skill.name}
                  </Badge>
                ))}
              </div>
            </div>

            {candidateDrawer.resume && (
              <div className="pt-2">
                <Button asChild size="sm" variant="outline">
                  <a href={api.url(`/resumes/${candidateDrawer.resume.id}/file`)} target="_blank" rel="noopener noreferrer">
                    <FileText className="h-3.5 w-3.5" />
                    Open Candidate Resume File
                  </a>
                </Button>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-border/60">
              <Button variant="secondary" onClick={() => setCandidateDrawer(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  setSched(candidateDrawer);
                  setCandidateDrawer(null);
                }}
              >
                Schedule Interview
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Schedule Interview Modal */}
      {sched && (
        <Modal
          open
          onOpenChange={(o) => !o && setSched(null)}
          title={`Schedule Interview: ${sched.student.user.name}`}
          description="Send an invitation with meeting details and calendar time."
          size="md"
        >
          <div className="space-y-3 pt-1">
            <Field label="Round Title">
              <Input value={round} onChange={(e) => setRound(e.target.value)} placeholder="e.g. Technical Round 1" />
            </Field>
            <Field label="Date & Time">
              <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </Field>
            <Field label="Video Meeting Link (Google Meet, Teams, Zoom)">
              <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.google.com/..." />
            </Field>
            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="secondary" onClick={() => setSched(null)}>
                Cancel
              </Button>
              <Button loading={interview.isPending} disabled={!round || !when} onClick={() => interview.mutate()}>
                Schedule & Notify Candidate
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Final Offer Modal */}
      {offer && (
        <Modal
          open
          onOpenChange={(o) => !o && setOffer(null)}
          title={`Record Selection: ${offer.student.user.name}`}
          description="This marks the candidate as selected and records compensation for placement statistics."
          size="md"
        >
          <div className="space-y-3 pt-1">
            <Field label="Offered Package (LPA)" hint="Annual CTC in Lakhs per Annum">
              <Input inputMode="decimal" placeholder="e.g. 14.5" value={lpa} onChange={(e) => setLpa(e.target.value)} />
            </Field>
            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="secondary" onClick={() => setOffer(null)}>
                Cancel
              </Button>
              <Button
                loading={setSt.isPending}
                onClick={() => setSt.mutate({ id: offer.id, status: 'SELECTED', offerLpa: lpa ? Number(lpa) : undefined })}
              >
                Confirm Selection
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

void Skeleton;
