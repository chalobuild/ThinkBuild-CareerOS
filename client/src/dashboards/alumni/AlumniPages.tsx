import { useEffect, useState } from 'react';
import { Award, Bookmark, Handshake, Mail, MessageSquare, Plus, UserCheck, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, CardTitle, CardDescription, Skeleton, StatCard, StatusBadge } from '@/components/ui/card';
import { EmptyState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Textarea } from '@/components/ui/form';
import { Modal } from '@/components/ui/dialog';
import { useAct, useGet } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { fmtDate } from '@/lib/utils';
import { ReferralList } from '@/dashboards/student/StudentNetwork';

interface Profile {
  currentCompany?: string;
  designation?: string;
  experienceYears: number;
  skills: string[];
  bio?: string;
  linkedinUrl?: string;
  openToMentoring: boolean;
  verification: string;
  graduationYear: number;
}

export function AlumniHome() {
  const { data, isLoading } = useGet<{
    profile: Profile & { user: { name: string; email: string } };
    stats: { pendingRequests: number; activeMentees: number; openReferrals: number };
  }>('/alumni/me');

  const [f, setF] = useState({
    currentCompany: '',
    designation: '',
    experienceYears: '0',
    skills: '',
    bio: '',
    linkedinUrl: '',
    openToMentoring: false,
  });

  useEffect(() => {
    const p = data?.profile;
    if (p) {
      setF({
        currentCompany: p.currentCompany ?? '',
        designation: p.designation ?? '',
        experienceYears: String(p.experienceYears),
        skills: p.skills.join(', '),
        bio: p.bio ?? '',
        linkedinUrl: p.linkedinUrl ?? '',
        openToMentoring: p.openToMentoring,
      });
    }
  }, [data]);

  const save = useAct(
    () =>
      api.patch('/alumni/me', {
        ...f,
        experienceYears: Number(f.experienceYears) || 0,
        skills: f.skills.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    { success: 'Professional profile saved', invalidate: ['/alumni/me'] }
  );

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF({ ...f, [k]: e.target.value });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alumni Profile & Mentorship"
        description="Students from your alma mater discover your profile to request career guidance and referrals."
        actions={data && <StatusBadge status={data.profile.verification} />}
      />

      {data?.profile.verification === 'PENDING' && (
        <div className="rounded-xl border border-warning/40 bg-warning-soft/60 p-4 text-xs text-warning shadow-subtle">
          <strong>Verification in Progress:</strong> Your college placement cell is reviewing your alumni credentials. You will appear in the student mentor directory once approved.
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="Pending Guidance Requests" value={data?.stats.pendingRequests} hint="Awaiting your response" loading={isLoading} />
        <StatCard label="Active Mentees" value={data?.stats.activeMentees} hint="Students under guidance" loading={isLoading} />
        <StatCard label="Active Referrals" value={data?.stats.openReferrals} hint="Referral links posted" loading={isLoading} />
      </div>

      {isLoading ? (
        <Skeleton className="h-64 max-w-2xl" />
      ) : (
        <Card className="max-w-3xl shadow-card">
          <CardHeader>
            <CardTitle className="text-sm">Professional Experience & Availability</CardTitle>
            <CardDescription className="text-2xs">Your current role, organization, and guidance preferences</CardDescription>
          </CardHeader>
          <CardBody className="p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Current Organization">
                <Input value={f.currentCompany} onChange={set('currentCompany')} placeholder="e.g. Google, Amazon, Startup" />
              </Field>
              <Field label="Job Title / Designation">
                <Input value={f.designation} onChange={set('designation')} placeholder="e.g. Senior Software Engineer" />
              </Field>
              <Field label="Total Years of Industry Experience">
                <Input inputMode="numeric" value={f.experienceYears} onChange={set('experienceYears')} />
              </Field>
              <Field label="LinkedIn Profile URL">
                <Input placeholder="https://linkedin.com/in/..." value={f.linkedinUrl} onChange={set('linkedinUrl')} />
              </Field>
              <Field label="Core Skills & Technologies" hint="Comma separated" className="sm:col-span-2">
                <Input value={f.skills} onChange={set('skills')} placeholder="React, Node.js, Distributed Systems, System Design" />
              </Field>
              <Field label="Bio & Advice to Juniors" className="sm:col-span-2">
                <Textarea
                  rows={4}
                  value={f.bio}
                  onChange={set('bio')}
                  placeholder="Share your career path, interview tips, or topics you are happy to mentor students on..."
                />
              </Field>
              <div className="sm:col-span-2 p-3 rounded-lg border border-border/70 bg-muted/20">
                <label className="flex items-center gap-2.5 text-xs font-medium text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    className="rounded border-border text-accent focus:ring-accent"
                    checked={f.openToMentoring}
                    onChange={(e) => setF({ ...f, openToMentoring: e.target.checked })}
                  />
                  <span>Open to mentoring students from my college</span>
                </label>
              </div>
              <div className="sm:col-span-2 pt-2 flex justify-end border-t border-border/70">
                <Button loading={save.isPending} onClick={() => save.mutate()}>
                  Save Profile
                </Button>
              </div>
            </div>
          </CardBody>
        </Card>
      )}
    </div>
  );
}

export function AlumniMentorship() {
  const { data, isLoading } = useGet<{
    requests: {
      id: string;
      topic: string;
      message: string;
      status: string;
      createdAt: string;
      student: { graduationYear: number; department?: { name: string }; user: { name: string; email: string } };
    }[];
  }>('/alumni/mentorship/incoming');

  const [reply, setReply] = useState<{ id: string; status: string } | null>(null);
  const [text, setText] = useState('');

  const act = useAct(
    () => api.patch(`/alumni/mentorship/${reply!.id}`, { status: reply!.status, response: text || undefined }),
    {
      success: 'Mentorship response recorded',
      invalidate: ['/alumni'],
      onSuccess: () => {
        setReply(null);
        setText('');
      },
    }
  );

  const done = useAct((id: string) => api.patch(`/alumni/mentorship/${id}`, { status: 'COMPLETED' }), {
    success: 'Mentorship session marked completed',
    invalidate: ['/alumni'],
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Mentorship Requests"
        description="Connect with aspiring juniors seeking resume reviews, career guidance, and interview advice."
      />

      {isLoading ? (
        <Skeleton className="h-32" />
      ) : !data?.requests.length ? (
        <EmptyState
          title="No mentorship requests yet"
          description="Make sure 'Open to mentoring' is enabled on your profile so students can discover you."
        />
      ) : (
        <div className="space-y-3">
          {data.requests.map((r) => (
            <Card key={r.id} className="shadow-card border-border/80">
              <CardBody className="p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-bold text-xs text-foreground">
                      {r.student.user.name} <span className="font-normal text-muted-foreground">· Topic: {r.topic}</span>
                    </div>
                    <div className="text-2xs text-muted-foreground mt-0.5">
                      {r.student.department?.name ?? 'Engineering'} · Class of {r.student.graduationYear} · Requested on {fmtDate(r.createdAt)}
                    </div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>

                <div className="rounded-lg bg-muted/40 p-3 text-xs text-muted-foreground leading-relaxed border border-border/60">
                  "{r.message}"
                </div>

                <div className="pt-2 border-t border-border/60 flex items-center justify-between">
                  <span className="text-2xs text-muted-foreground">{r.student.user.email}</span>
                  <div className="flex gap-2">
                    {r.status === 'PENDING' && (
                      <>
                        <Button size="xs" variant="primary" onClick={() => setReply({ id: r.id, status: 'ACCEPTED' })}>
                          Accept & Connect
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => setReply({ id: r.id, status: 'DECLINED' })}>
                          Decline
                        </Button>
                      </>
                    )}
                    {r.status === 'ACCEPTED' && (
                      <Button size="xs" variant="outline" onClick={() => done.mutate(r.id)}>
                        Mark Completed
                      </Button>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
      )}

      {reply && (
        <Modal
          open
          onOpenChange={() => setReply(null)}
          title={reply.status === 'ACCEPTED' ? 'Accept Mentorship Request' : 'Decline Request'}
          description="Send a message or note to the student with connection instructions."
          size="md"
        >
          <div className="space-y-3 pt-1">
            <Field label="Message to Student (Optional)">
              <Textarea
                rows={4}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={
                  reply.status === 'ACCEPTED'
                    ? 'Share your preferred time to connect or calendar scheduling link...'
                    : 'A brief encouraging note...'
                }
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="secondary" onClick={() => setReply(null)}>
                Cancel
              </Button>
              <Button loading={act.isPending} onClick={() => act.mutate()}>
                Send Response
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function AlumniReferrals() {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ company: '', role: '', details: '', applyUrl: '' });

  const create = useAct(
    () => api.post('/alumni/referrals', { ...f, applyUrl: f.applyUrl || undefined }),
    {
      success: 'Referral posted and students notified',
      invalidate: ['/alumni'],
      onSuccess: () => {
        setOpen(false);
        setF({ company: '', role: '', details: '', applyUrl: '' });
      },
    }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Employee Referrals"
        description="Share internal job openings and refer students from your alma mater to roles at your company."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Post New Referral
          </Button>
        }
      />

      <ReferralList />

      {open && (
        <Modal open onOpenChange={setOpen} title="Post an Employee Referral" size="md">
          <div className="space-y-3 pt-1">
            <Field label="Company Name">
              <Input
                placeholder="e.g. Google, Microsoft, Stripe"
                value={f.company}
                onChange={(e) => setF({ ...f, company: e.target.value })}
              />
            </Field>
            <Field label="Role Title">
              <Input
                placeholder="e.g. Software Engineer (Backend)"
                value={f.role}
                onChange={(e) => setF({ ...f, role: e.target.value })}
              />
            </Field>
            <Field label="Referral Details & Requirements" hint="Mention target teams, qualifications, and how to reach you (20+ chars)">
              <Textarea
                rows={4}
                value={f.details}
                onChange={(e) => setF({ ...f, details: e.target.value })}
                placeholder="We are looking for engineers with experience in..."
              />
            </Field>
            <Field label="Careers URL (Optional)">
              <Input
                placeholder="https://company.com/careers/..."
                value={f.applyUrl}
                onChange={(e) => setF({ ...f, applyUrl: e.target.value })}
              />
            </Field>
            <div className="flex justify-end gap-2 pt-2 border-t border-border/60">
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                loading={create.isPending}
                disabled={!f.company.trim() || !f.role.trim() || f.details.length < 20}
                onClick={() => create.mutate()}
              >
                Post Referral
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
