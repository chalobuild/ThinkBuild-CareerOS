import { zodResolver } from '@hookform/resolvers/zod';
import {
  ExternalLink, Plus, Search, LayoutGrid, Table as TableIcon, CheckCircle2, XCircle,
  AlertCircle, Building2, MapPin, Calendar, Clock, DollarSign, ShieldCheck, ChevronRight
} from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, Skeleton, StatusBadge } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Pagination, Table, TableSkeleton, Td, Th } from '@/components/ui/table';
import { useAct, useGet } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { handleFormError } from '@/hooks/useFormError';
import { api, type Paged } from '@/lib/api';
import { fmtDate, fmtLpa, fmtPay as pay, titleCase } from '@/lib/utils';

export interface Opp {
  id: string;
  title: string;
  companyName: string;
  type: string;
  mode: 'ON_CAMPUS' | 'OFF_CAMPUS';
  location?: string;
  workMode: string;
  description: string;
  ctcMinLpa?: string | null;
  ctcMaxLpa?: string | null;
  stipendMonthly?: number | null;
  deadline?: string | null;
  skillsRequired: string[];
  applyUrl?: string | null;
  minCgpa?: string | null;
  maxBacklogs?: number | null;
  status: string;
  _count?: { applications: number };
  eligibility?: { eligible: boolean; reasons: string[] };
  myApplication?: { id: string; status: string } | null;
}

function EligibilityModal({ opp, onClose }: { opp: Opp; onClose: () => void }) {
  const isEligible = opp.eligibility?.eligible ?? false;
  const reasons = opp.eligibility?.reasons ?? [];

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title="Eligibility Criteria Assessment"
      description={`${opp.title} at ${opp.companyName}`}
      size="md"
    >
      <div className="space-y-4 pt-1">
        <div
          className={`rounded-lg border p-3.5 flex items-start gap-3 ${
            isEligible
              ? 'border-success/40 bg-success-soft/50 text-success'
              : 'border-danger/40 bg-danger-soft/50 text-danger'
          }`}
        >
          {isEligible ? (
            <CheckCircle2 className="h-5 w-5 shrink-0 text-success mt-0.5" />
          ) : (
            <XCircle className="h-5 w-5 shrink-0 text-danger mt-0.5" />
          )}
          <div>
            <div className="font-semibold text-xs text-foreground">
              {isEligible ? 'You meet all eligibility criteria' : 'Eligibility criteria not met'}
            </div>
            <p className="text-2xs text-muted-foreground mt-0.5">
              {isEligible
                ? 'Your academic record matches the company requirements. You can submit your application.'
                : 'The company placement policy has set criteria that currently exclude your profile.'}
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-foreground uppercase tracking-wider">Evaluation Details</span>
          <div className="rounded-lg border border-border/70 divide-y divide-border/60 bg-muted/20 text-xs">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-muted-foreground">Minimum CGPA Required</span>
              <span className="font-medium text-foreground">{opp.minCgpa ?? 'No minimum specified'}</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-muted-foreground">Maximum Active Backlogs</span>
              <span className="font-medium text-foreground">
                {opp.maxBacklogs != null ? `${opp.maxBacklogs} allowed` : 'No restriction'}
              </span>
            </div>
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-muted-foreground">Opportunity Mode</span>
              <span className="font-medium text-foreground">
                {opp.mode === 'ON_CAMPUS' ? 'On-Campus Drive (College Verified)' : 'Off-Campus Link'}
              </span>
            </div>
            {reasons.length > 0 && (
              <div className="p-3 bg-card space-y-1">
                <span className="text-2xs font-semibold text-danger">Specific Disqualification Reasons:</span>
                <ul className="list-disc pl-4 space-y-0.5 text-2xs text-muted-foreground">
                  {reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2 border-t border-border/60">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}

function ApplyModal({ opp, onClose }: { opp: Opp; onClose: () => void }) {
  const profile = useGet<{ student: { resumes: { id: string; label: string; isPrimary: boolean }[] } }>('/students/me');
  const [resumeId, setResumeId] = useState('');
  const [note, setNote] = useState('');

  const apply = useAct(
    () =>
      api.post<{ externalUrl?: string }>(`/opportunities/${opp.id}/apply`, {
        resumeId: resumeId || undefined,
        coverNote: note || undefined,
      }),
    {
      success: opp.mode === 'OFF_CAMPUS' ? 'Added to your tracker' : 'Application submitted successfully',
      invalidate: ['/opportunities', '/students/me/dashboard', '/applications'],
      onSuccess: (r) => {
        if (r.externalUrl) window.open(r.externalUrl, '_blank', 'noopener');
        onClose();
      },
    }
  );

  const resumes = profile.data?.student.resumes ?? [];

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title={`Apply to ${opp.companyName}`}
      description={opp.title}
      size="md"
    >
      <div className="space-y-4 pt-1">
        {opp.mode === 'OFF_CAMPUS' && (
          <div className="rounded-lg bg-muted/60 p-3 text-xs text-muted-foreground">
            This position is hosted on the employer's official website. CareerOS will record your submission and open the employer portal in a new tab.
          </div>
        )}

        <Field
          label="Select Resume to Submit"
          hint={resumes.length ? undefined : 'No resumes found. Please upload one in Profile & resume first.'}
        >
          <Select value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
            <option value="">Use primary resume</option>
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
                {r.isPrimary ? ' (Primary)' : ''}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Cover Note to Hiring Team (Optional)">
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Briefly state your relevant project experience, technical strengths, or passion for this role..."
            maxLength={1500}
            rows={3}
          />
        </Field>

        <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={apply.isPending} onClick={() => apply.mutate()}>
            {opp.mode === 'OFF_CAMPUS' ? 'Open Link & Track' : 'Submit Application'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const submitSchema = z.object({
  title: z.string().min(3, 'Enter the role title'),
  companyName: z.string().min(2, 'Enter the company name'),
  applyUrl: z.string().url('Enter the full link including https://'),
  type: z.enum(['JOB', 'INTERNSHIP']),
});

function SubmitModal({ onClose }: { onClose: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof submitSchema>>({
    resolver: zodResolver(submitSchema),
    defaultValues: { type: 'JOB' },
  });

  const submit = useAct((v: z.infer<typeof submitSchema>) => api.post('/opportunities/submit/off-campus', v), {
    success: 'Shared with your placement cell for verification',
    invalidate: ['/opportunities'],
    onSuccess: onClose,
  });

  return (
    <Modal
      open
      onOpenChange={(o) => !o && onClose()}
      title="Share an Off-Campus Opportunity"
      description="Your placement officer verifies the link before it is published to all students."
      size="md"
    >
      <form
        className="space-y-4 pt-1"
        onSubmit={handleSubmit(async (v) => {
          try {
            await submit.mutateAsync(v);
          } catch (e) {
            handleFormError(e, setError);
          }
        })}
      >
        <Field label="Role Title" error={errors.title?.message}>
          <Input placeholder="e.g. Associate Software Engineer" {...register('title')} />
        </Field>
        <Field label="Company Name" error={errors.companyName?.message}>
          <Input placeholder="e.g. Google, Microsoft, Adobe" {...register('companyName')} />
        </Field>
        <Field label="Application URL" error={errors.applyUrl?.message}>
          <Input placeholder="https://careers.company.com/jobs/..." {...register('applyUrl')} />
        </Field>
        <Field label="Position Type">
          <Select {...register('type')}>
            <option value="JOB">Full-Time Job</option>
            <option value="INTERNSHIP">Internship</option>
          </Select>
        </Field>
        <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Send for Verification
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function StudentOpportunities() {
  const [q, setQ] = useState('');
  const [mode, setMode] = useState('');
  const [type, setType] = useState('');
  const [eligibleOnly, setEligibleOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [viewMode, setViewMode] = useState<'CARD' | 'TABLE'>('CARD');

  const [applying, setApplying] = useState<Opp | null>(null);
  const [eligibilityChecking, setEligibilityChecking] = useState<Opp | null>(null);
  const [sharing, setSharing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const dq = useDebounce(q);
  const { data, isLoading, error, refetch } = useGet<Paged<Opp>>(
    '/opportunities',
    { q: dq, mode, type, page, eligibleOnly: eligibleOnly ? 'true' : undefined },
    { keepPrevious: true }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Opportunities & Campus Drives"
        description="Explore active placement drives, verified corporate partner postings, and off-campus roles."
        actions={
          <Button variant="outline" size="sm" onClick={() => setSharing(true)}>
            <Plus className="h-3.5 w-3.5" />
            Share Off-Campus Opportunity
          </Button>
        }
      />

      {/* Filter and View Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border/70 pb-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-8 text-xs"
              placeholder="Search title, company, skills..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              aria-label="Search opportunities"
            />
          </div>

          <Select
            className="w-36 text-xs"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value);
              setPage(1);
            }}
            aria-label="Drive Mode"
          >
            <option value="">All Modes</option>
            <option value="ON_CAMPUS">On-Campus</option>
            <option value="OFF_CAMPUS">Off-Campus</option>
          </Select>

          <Select
            className="w-36 text-xs"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            aria-label="Role Type"
          >
            <option value="">Jobs & Internships</option>
            <option value="JOB">Full-Time Jobs</option>
            <option value="INTERNSHIP">Internships</option>
          </Select>

          <label className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground cursor-pointer px-2 py-1.5 rounded-lg border border-border/60 bg-muted/20">
            <input
              type="checkbox"
              className="rounded border-border text-accent focus:ring-accent"
              checked={eligibleOnly}
              onChange={(e) => setEligibleOnly(e.target.checked)}
            />
            <span>Eligible for me only</span>
          </label>
        </div>

        {/* View Switcher Toggle */}
        <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border/60 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('CARD')}
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === 'CARD' ? 'bg-card text-foreground shadow-subtle' : 'text-muted-foreground hover:text-foreground'
            }`}
            aria-label="Card view"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('TABLE')}
            className={`p-1.5 rounded-md transition-colors ${
              viewMode === 'TABLE' ? 'bg-card text-foreground shadow-subtle' : 'text-muted-foreground hover:text-foreground'
            }`}
            aria-label="Table view"
          >
            <TableIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        viewMode === 'CARD' ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-32 w-full" />
            ))}
          </div>
        ) : (
          <TableSkeleton cols={6} />
        )
      ) : !data?.data.length ? (
        <EmptyState
          title="No opportunities found"
          description="Try relaxing your search terms or filters, or share an off-campus link for placement cell review."
          action={
            <Button variant="secondary" onClick={() => setSharing(true)}>
              Share an Opportunity
            </Button>
          }
        />
      ) : viewMode === 'TABLE' ? (
        <div className="space-y-4">
          <Table>
            <thead>
              <tr>
                <Th>Position & Company</Th>
                <Th>Mode & Type</Th>
                <Th>Compensation</Th>
                <Th>Deadline</Th>
                <Th>Eligibility</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.data.map((o) => {
                const applied = o.myApplication != null;
                const eligible = o.eligibility?.eligible ?? true;
                return (
                  <tr key={o.id}>
                    <Td>
                      <div className="font-semibold text-foreground text-xs">{o.title}</div>
                      <div className="text-2xs text-muted-foreground">{o.companyName} · {titleCase(o.workMode)}</div>
                    </Td>
                    <Td>
                      <div className="flex items-center gap-1.5">
                        <Badge tone={o.mode === 'ON_CAMPUS' ? 'accent' : 'neutral'}>
                          {o.mode === 'ON_CAMPUS' ? 'On-Campus' : 'Off-Campus'}
                        </Badge>
                        <Badge tone="neutral">{titleCase(o.type)}</Badge>
                      </div>
                    </Td>
                    <Td className="text-xs font-medium text-foreground">{pay(o)}</Td>
                    <Td className="text-xs text-muted-foreground">{fmtDate(o.deadline)}</Td>
                    <Td>
                      <button
                        type="button"
                        onClick={() => setEligibilityChecking(o)}
                        className="inline-flex items-center gap-1 hover:opacity-80"
                      >
                        {eligible ? (
                          <Badge tone="success">Eligible</Badge>
                        ) : (
                          <Badge tone="danger">Ineligible</Badge>
                        )}
                      </button>
                    </Td>
                    <Td className="text-right">
                      {applied ? (
                        <StatusBadge status={o.myApplication!.status} />
                      ) : (
                        <Button
                          size="sm"
                          disabled={!eligible}
                          onClick={() => setApplying(o)}
                        >
                          Apply
                        </Button>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      ) : (
        <div className="space-y-4">
          {data.data.map((o) => {
            const applied = o.myApplication != null;
            const eligible = o.eligibility?.eligible ?? true;
            const expanded = expandedId === o.id;

            return (
              <Card key={o.id} className="shadow-card border-border/80 transition-all hover:border-accent/40">
                <CardBody className="p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : o.id)}
                          className="text-left text-base font-bold text-foreground hover:text-accent transition-colors"
                        >
                          {o.title}
                        </button>
                        <Badge tone={o.mode === 'ON_CAMPUS' ? 'accent' : 'neutral'}>
                          {o.mode === 'ON_CAMPUS' ? 'On-Campus Drive' : 'Off-Campus Link'}
                        </Badge>
                        <Badge tone="neutral">{titleCase(o.type)}</Badge>
                        <Badge tone="neutral">{titleCase(o.workMode)}</Badge>
                      </div>

                      <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground">{o.companyName}</span>
                        {o.location && <span>· {o.location}</span>}
                        <span>· Compensation: <strong className="text-foreground">{pay(o)}</strong></span>
                        {o.deadline && <span>· Deadline: {fmtDate(o.deadline)}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEligibilityChecking(o)}
                        className="cursor-pointer"
                        title="Click to inspect eligibility breakdown"
                      >
                        {eligible ? (
                          <Badge tone="success" dot>Eligible</Badge>
                        ) : (
                          <Badge tone="danger" dot>Ineligible</Badge>
                        )}
                      </button>

                      {applied ? (
                        <div className="flex items-center gap-1.5">
                          <span className="text-2xs text-muted-foreground">Status:</span>
                          <StatusBadge status={o.myApplication!.status} />
                        </div>
                      ) : (
                        <Button
                          size="sm"
                          disabled={!eligible}
                          onClick={() => setApplying(o)}
                        >
                          Apply Now
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Skills tags */}
                  {o.skillsRequired.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {o.skillsRequired.map((s) => (
                        <Badge key={s} tone="neutral" className="text-2xs">
                          {s}
                        </Badge>
                      ))}
                    </div>
                  )}

                  {/* Collapsible Details */}
                  {expanded && (
                    <div className="border-t border-border/60 pt-3 space-y-3 text-xs leading-relaxed animate-in fade-in-50">
                      <div>
                        <span className="font-semibold text-foreground">Job Description & Responsibilities</span>
                        <p className="text-muted-foreground whitespace-pre-line mt-1">{o.description}</p>
                      </div>
                      <div className="flex items-center gap-4 text-2xs text-muted-foreground">
                        {o.minCgpa && <span>Minimum CGPA: {o.minCgpa}</span>}
                        {o.maxBacklogs != null && <span>Max Backlogs: {o.maxBacklogs}</span>}
                        <span>Applications Tracked: {o._count?.applications ?? 0}</span>
                      </div>
                    </div>
                  )}
                </CardBody>
              </Card>
            );
          })}
          <Pagination meta={data.meta} onPage={setPage} />
        </div>
      )}

      {applying && <ApplyModal opp={applying} onClose={() => setApplying(null)} />}
      {eligibilityChecking && <EligibilityModal opp={eligibilityChecking} onClose={() => setEligibilityChecking(null)} />}
      {sharing && <SubmitModal onClose={() => setSharing(false)} />}
    </div>
  );
}
