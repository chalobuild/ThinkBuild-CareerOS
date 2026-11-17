import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Search, Plus, Building2, Users, Mail, ExternalLink, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, CardTitle, CardDescription, Skeleton, StatCard, StatusBadge } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Pagination, Table, TableSkeleton, Td, Th } from '@/components/ui/table';
import { useAct, useGet } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import { api, type Paged } from '@/lib/api';
import { fmtDate, titleCase } from '@/lib/utils';
import { useAuth } from '@/store/auth';

export function RecruiterHome() {
  const { user } = useAuth();
  const { data, isLoading, error, refetch } = useGet<{
    openings: number;
    applications: number;
    byStatus: { status: string; count: number }[];
    awaitingCollegeApproval: number;
    recent: {
      id: string;
      appliedAt: string;
      opportunity: { id: string; title: string };
      student: { user: { name: string; email: string }; college: { name: string } };
    }[];
  }>('/recruiter/dashboard');

  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const c = (s: string) => data?.byStatus.find((x) => x.status === s)?.count ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border/70 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {user?.company?.name ?? 'Corporate Recruiter Workspace'}
            </h1>
            <Badge tone="accent">Hiring Portal</Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            Campus recruitment pipeline, talent screening, and multi-college hiring drives.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button asChild size="sm" variant="outline">
            <Link to="/recruiter/candidates">
              <Search className="h-3.5 w-3.5" />
              Search Talent
            </Link>
          </Button>
          <Button asChild size="sm" variant="primary">
            <Link to="/recruiter/opportunities/new">
              <Plus className="h-3.5 w-3.5" />
              Post Opportunity
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active Job Postings" value={data?.openings} hint="Live across campus drives" loading={isLoading} />
        <StatCard label="Total Applications" value={data?.applications} hint="Submitted by students" loading={isLoading} />
        <StatCard label="Shortlisted Candidates" value={c('SHORTLISTED')} hint="In active hiring funnel" loading={isLoading} />
        <StatCard
          label="Awaiting College Approval"
          value={data?.awaitingCollegeApproval}
          hint="College placement cell review"
          loading={isLoading}
        />
      </div>

      <Card className="shadow-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-sm">Recent Applications Received</CardTitle>
            <CardDescription className="text-2xs">Latest submissions from campus drives</CardDescription>
          </div>
          <Button asChild size="xs" variant="outline">
            <Link to="/recruiter/opportunities">View All Drives</Link>
          </Button>
        </CardHeader>
        <CardBody className="p-0">
          {isLoading ? (
            <TableSkeleton cols={4} />
          ) : !data?.recent.length ? (
            <div className="py-12 text-center text-xs text-muted-foreground">
              No applications received yet. Post an on-campus opportunity to start receiving candidate applications.
            </div>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Candidate</Th>
                  <Th>College / University</Th>
                  <Th>Applied Position</Th>
                  <Th>Applied On</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {data.recent.map((r) => (
                  <tr key={r.id}>
                    <Td className="font-semibold text-foreground text-xs">{r.student.user.name}</Td>
                    <Td className="text-xs">{r.student.college.name}</Td>
                    <Td className="text-xs font-medium text-foreground">{r.opportunity.title}</Td>
                    <Td className="text-xs text-muted-foreground">{fmtDate(r.appliedAt)}</Td>
                    <Td className="text-right">
                      <Button asChild size="xs" variant="outline">
                        <Link to={`/recruiter/opportunities/${r.opportunity.id}/applicants`}>
                          Open ATS
                        </Link>
                      </Button>
                    </Td>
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

export function RecruiterCandidates() {
  const [q, setQ] = useState('');
  const [skill, setSkill] = useState('');
  const [minCgpa, setMin] = useState('');
  const [page, setPage] = useState(1);
  const [msg, setMsg] = useState<{ id: string; name: string } | null>(null);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');

  const ds = useDebounce(skill);
  const dq = useDebounce(q);
  const dm = useDebounce(minCgpa);

  const { data, isLoading, error, refetch } = useGet<
    Paged<{
      id: string;
      cgpa: string | null;
      graduationYear: number;
      user: { name: string; email: string };
      department?: { name: string };
      college: { name: string };
      skills: { skill: { name: string } }[];
    }>
  >('/recruiter/candidates', { q: dq, skill: ds, minCgpa: dm, page }, { keepPrevious: true });

  const send = useAct(
    () => api.post('/recruiter/messages', { studentId: msg!.id, subject, body }),
    {
      success: 'Message delivered to candidate',
      onSuccess: () => {
        setMsg(null);
        setSubject('');
        setBody('');
      },
    }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Talent Discovery"
        description="Search verified, unplaced students across partnered institutions that approved your campus postings."
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-border/70 pb-3">
        <div className="relative min-w-[200px] flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-8 text-xs"
            placeholder="Search candidate name..."
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            aria-label="Name"
          />
        </div>

        <Input
          className="w-48 text-xs"
          placeholder="Skill (e.g. React, Python)"
          value={skill}
          onChange={(e) => {
            setSkill(e.target.value);
            setPage(1);
          }}
          aria-label="Skill"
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

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : !data?.data.length ? (
        <EmptyState
          title="No candidates match your criteria"
          description="Candidates become discoverable when colleges approve your on-campus job postings."
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {data.data.map((c) => (
              <Card key={c.id} className="shadow-card border-border/80 hover:border-accent/40 transition-colors">
                <CardBody className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-foreground text-xs">{c.user.name}</div>
                      <div className="text-2xs text-muted-foreground">
                        {c.college.name} · {c.department?.name ?? 'Engineering'} · Class of {c.graduationYear}
                      </div>
                    </div>
                    <Badge tone="accent" className="font-mono text-2xs">
                      CGPA {c.cgpa ?? '—'}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {c.skills.map((s) => (
                      <Badge key={s.skill.name} tone="neutral" className="text-2xs">
                        {s.skill.name}
                      </Badge>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-border/60 flex justify-end">
                    <Button size="xs" variant="outline" onClick={() => setMsg({ id: c.id, name: c.user.name })}>
                      <Mail className="h-3 w-3" />
                      Message Candidate
                    </Button>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
          <Pagination meta={data?.meta} onPage={setPage} />
        </div>
      )}

      {msg && (
        <Modal
          open
          onOpenChange={() => setMsg(null)}
          title={`Direct Message: ${msg.name}`}
          description="This invitation will be sent to the student's notification center and registered email."
          size="md"
        >
          <div className="space-y-3 pt-1">
            <Field label="Subject Line">
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Opportunity Discussion - Software Engineer"
              />
            </Field>
            <Field label="Message">
              <Textarea
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Share role details, requirements, or next steps..."
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="secondary" onClick={() => setMsg(null)}>
                Cancel
              </Button>
              <Button loading={send.isPending} disabled={subject.length < 3 || body.length < 10} onClick={() => send.mutate()}>
                Send Invitation
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function RecruiterCompany() {
  const { data, isLoading } = useGet<{
    company: {
      name: string;
      website?: string;
      industry?: string;
      size?: string;
      description?: string;
      verification: string;
    };
    profile: { designation?: string; phone?: string };
  }>('/recruiter/company');

  const [f, setF] = useState({
    name: '',
    website: '',
    industry: '',
    size: '',
    description: '',
    designation: '',
    phone: '',
  });

  useEffect(() => {
    if (data) {
      setF({
        name: data.company.name,
        website: data.company.website ?? '',
        industry: data.company.industry ?? '',
        size: data.company.size ?? '',
        description: data.company.description ?? '',
        designation: data.profile.designation ?? '',
        phone: data.profile.phone ?? '',
      });
    }
  }, [data]);

  const save = useAct(() => api.patch('/recruiter/company', f), {
    success: 'Company profile updated successfully',
    invalidate: ['/recruiter/company'],
  });

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Corporate Profile & Settings"
        description="Students and college placement cells review this organization profile on your postings."
        actions={data && <StatusBadge status={data.company.verification} />}
      />

      {isLoading ? (
        <Skeleton className="h-64 max-w-2xl" />
      ) : (
        <Card className="max-w-3xl shadow-card">
          <CardBody className="p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company Legal Name">
                <Input value={f.name} onChange={set('name')} />
              </Field>
              <Field label="Corporate Website">
                <Input value={f.website} onChange={set('website')} placeholder="https://company.com" />
              </Field>
              <Field label="Industry Sector">
                <Input value={f.industry} onChange={set('industry')} placeholder="e.g. Information Technology" />
              </Field>
              <Field label="Company Size">
                <Input value={f.size} onChange={set('size')} placeholder="e.g. 500-1000 employees" />
              </Field>
              <Field label="Your Title / Designation">
                <Input value={f.designation} onChange={set('designation')} placeholder="e.g. Lead Campus Recruiter" />
              </Field>
              <Field label="Contact Phone">
                <Input value={f.phone} onChange={set('phone')} placeholder="+91 98765 43210" />
              </Field>
              <Field label="About Organization" className="sm:col-span-2">
                <Textarea
                  rows={4}
                  value={f.description}
                  onChange={set('description')}
                  placeholder="Overview of company culture, products, and mission..."
                />
              </Field>
              <div className="sm:col-span-2 pt-2 flex justify-end border-t border-border/70">
                <Button loading={save.isPending} onClick={() => save.mutate()}>
                  Save Corporate Profile
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

void Select;
void fmtDate;
void titleCase;
