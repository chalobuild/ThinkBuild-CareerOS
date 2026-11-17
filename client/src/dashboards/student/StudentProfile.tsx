import { zodResolver } from '@hookform/resolvers/zod';
import { FileText, Star, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/dialog';
import { Badge, Card, CardBody, CardHeader, Skeleton, StatusBadge } from '@/components/ui/card';
import { ErrorState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useAct, useGet } from '@/hooks/useApi';
import { handleFormError } from '@/hooks/useFormError';
import { api } from '@/lib/api';
import { fmtDate } from '@/lib/utils';
import { confirmDialog } from '@/store/dialog';
import { toast } from '@/store/toast';

interface Student {
  id: string; verification: string; placementStatus: string; graduationYear: number; cgpa: string | null; backlogs: number; phone: string | null; bio: string | null;
  linkedinUrl: string | null; githubUrl: string | null; portfolioUrl: string | null; departmentId: string | null; enrollmentNo: string;
  skills: { level: number; skill: { name: string } }[]; certifications: { id: string; title: string; issuer: string; issuedOn: string | null }[];
  resumes: { id: string; label: string; fileName: string; sizeBytes: number; isPrimary: boolean; createdAt: string }[];
}

const num = (min: number, max: number, msg: string) => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number({ invalid_type_error: msg }).min(min, msg).max(max, msg).optional());
const schema = z.object({
  departmentId: z.string().optional(), graduationYear: num(2020, 2040, 'Enter a valid year'), cgpa: num(0, 10, 'CGPA must be between 0 and 10'), backlogs: num(0, 30, 'Enter 0 or more'),
  phone: z.string().regex(/^[0-9+\-\s]{8,15}$/, 'Enter a valid phone number').optional().or(z.literal('')), bio: z.string().max(600, 'Keep it under 600 characters').optional(),
  linkedinUrl: z.string().url('Enter the full URL').optional().or(z.literal('')), githubUrl: z.string().url('Enter the full URL').optional().or(z.literal('')), portfolioUrl: z.string().url('Enter the full URL').optional().or(z.literal('')),
});

function ProfileForm({ s }: { s: Student }) {
  const colleges = useGet<{ colleges: { id: string; departments: { id: string; name: string }[] }[] }>('/public/colleges');
  const deps = colleges.data?.colleges.flatMap((c) => c.departments) ?? [];
  const { register, handleSubmit, setError, reset, formState: { errors, isSubmitting, isDirty } } = useForm<Record<string, unknown>>({ resolver: zodResolver(schema) as never });
  useEffect(() => { reset({ departmentId: s.departmentId ?? '', graduationYear: s.graduationYear, cgpa: s.cgpa ?? '', backlogs: s.backlogs, phone: s.phone ?? '', bio: s.bio ?? '', linkedinUrl: s.linkedinUrl ?? '', githubUrl: s.githubUrl ?? '', portfolioUrl: s.portfolioUrl ?? '' }); }, [s, reset, deps.length]);
  const save = useAct((v: Record<string, unknown>) => api.patch('/students/me', v), { success: 'Profile saved. Your TPO will re-verify academic details.', invalidate: ['/students/me'] });
  const e = (k: string) => errors[k]?.message as string | undefined;
  return (
    <Card>
      <CardHeader><h2>Academic & contact details</h2><StatusBadge status={s.verification} /></CardHeader>
      <CardBody>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(async (v) => { try { await save.mutateAsync(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' ? null : x]))); } catch (err) { handleFormError(err, setError as never); } })}>
          <Field label="Enrollment number"><Input value={s.enrollmentNo} disabled readOnly /></Field>
          <Field label="Department" error={e('departmentId')}><Select {...register('departmentId')}><option value="">Select department</option>{deps.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select></Field>
          <Field label="CGPA" error={e('cgpa')}><Input inputMode="decimal" {...register('cgpa')} /></Field>
          <Field label="Active backlogs" error={e('backlogs')}><Input inputMode="numeric" {...register('backlogs')} /></Field>
          <Field label="Graduation year" error={e('graduationYear')}><Input inputMode="numeric" {...register('graduationYear')} /></Field>
          <Field label="Phone" error={e('phone')}><Input {...register('phone')} /></Field>
          <Field label="LinkedIn" error={e('linkedinUrl')}><Input placeholder="https://linkedin.com/in/…" {...register('linkedinUrl')} /></Field>
          <Field label="GitHub" error={e('githubUrl')}><Input placeholder="https://github.com/…" {...register('githubUrl')} /></Field>
          <Field label="Portfolio" error={e('portfolioUrl')} className="sm:col-span-2"><Input placeholder="https://" {...register('portfolioUrl')} /></Field>
          <Field label="About you" error={e('bio')} className="sm:col-span-2"><Textarea {...register('bio')} /></Field>
          <div className="sm:col-span-2"><Button type="submit" loading={isSubmitting} disabled={!isDirty}>Save changes</Button></div>
        </form>
      </CardBody>
    </Card>
  );
}

function Skills({ s }: { s: Student }) {
  const [list, setList] = useState(s.skills.map((x) => ({ name: x.skill.name, level: x.level })));
  const [draft, setDraft] = useState('');
  useEffect(() => setList(s.skills.map((x) => ({ name: x.skill.name, level: x.level }))), [s]);
  const save = useAct(() => api.put('/students/me/skills', { skills: list }), { success: 'Skills saved', invalidate: ['/students/me'] });
  const add = () => { const n = draft.trim(); if (n && !list.some((l) => l.name.toLowerCase() === n.toLowerCase())) setList([...list, { name: n, level: 3 }]); setDraft(''); };
  return (
    <Card>
      <CardHeader><h2>Skills</h2><Button size="sm" onClick={() => save.mutate()} loading={save.isPending}>Save skills</Button></CardHeader>
      <CardBody>
        <div className="flex gap-2"><Input placeholder="Add a skill and press Enter" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} /><Button variant="secondary" onClick={add}>Add</Button></div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {list.length === 0 && <p className="text-sm text-muted-foreground">Recruiters search by skill. Add at least three.</p>}
          {list.map((l) => (<Badge key={l.name} tone="accent" className="gap-1 py-1">{l.name}<button aria-label={`Remove ${l.name}`} onClick={() => setList(list.filter((x) => x.name !== l.name))}><X className="h-3 w-3" /></button></Badge>))}
        </div>
      </CardBody>
    </Card>
  );
}

function Certifications({ s }: { s: Student }) {
  const [open, setOpen] = useState(false); const [f, setF] = useState({ title: '', issuer: '', issuedOn: '', credential: '' });
  const add = useAct(() => api.post('/students/me/certifications', { title: f.title, issuer: f.issuer, issuedOn: f.issuedOn || undefined, credential: f.credential || undefined }), { success: 'Certification added', invalidate: ['/students/me'], onSuccess: () => { setOpen(false); setF({ title: '', issuer: '', issuedOn: '', credential: '' }); } });
  const del = useAct((id: string) => api.del(`/students/me/certifications/${id}`), { invalidate: ['/students/me'] });
  return (
    <Card>
      <CardHeader><h2>Certifications</h2><Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Add</Button></CardHeader>
      <CardBody className="space-y-2">
        {s.certifications.length === 0 && <p className="text-sm text-muted-foreground">Courses and credentials that back up your skills.</p>}
        {s.certifications.map((c) => <div key={c.id} className="flex items-center justify-between text-sm"><div><div className="font-medium">{c.title}</div><div className="text-xs text-muted-foreground">{c.issuer}{c.issuedOn ? ` · ${fmtDate(c.issuedOn)}` : ''}</div></div><Button size="icon" variant="ghost" aria-label="Remove" onClick={() => del.mutate(c.id)}><Trash2 className="h-4 w-4" /></Button></div>)}
      </CardBody>
      {open && <Modal open onOpenChange={setOpen} title="Add certification"><div className="space-y-3"><Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><Field label="Issuer"><Input value={f.issuer} onChange={(e) => setF({ ...f, issuer: e.target.value })} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Issued on"><Input type="date" value={f.issuedOn} onChange={(e) => setF({ ...f, issuedOn: e.target.value })} /></Field><Field label="Credential link"><Input placeholder="https://" value={f.credential} onChange={(e) => setF({ ...f, credential: e.target.value })} /></Field></div><div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={add.isPending} disabled={f.title.length < 2 || f.issuer.length < 2} onClick={() => add.mutate()}>Add</Button></div></div></Modal>}
    </Card>
  );
}

function Resumes({ s }: { s: Student }) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const refresh = ['/students/me'];
  const primary = useAct((id: string) => api.patch(`/students/me/resumes/${id}/primary`), { invalidate: refresh, success: 'Primary resume updated' });
  const del = useAct((id: string) => api.del(`/students/me/resumes/${id}`), { invalidate: refresh, success: 'Resume deleted' });
  const upload = useAct(async (f: File) => { const fd = new FormData(); fd.append('file', f); fd.append('label', f.name.replace(/\.[^.]+$/, '')); return api.upload<{ textExtracted: boolean }>('/students/me/resumes', fd); }, {
    invalidate: refresh, onSuccess: (r) => toast[r.textExtracted ? 'success' : 'info'](r.textExtracted ? 'Resume uploaded' : 'Uploaded, but we could not read its text. AI review needs a text-based PDF or DOCX.'),
  });
  return (
    <Card>
      <CardHeader><h2>Resumes</h2>
        <input ref={ref} type="file" hidden accept=".pdf,.docx" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; if (f.size > 5 * 1024 * 1024) return toast.error('Resume must be under 5 MB'); setBusy(true); try { await upload.mutateAsync(f); } finally { setBusy(false); } }} />
        <Button size="sm" onClick={() => ref.current?.click()} loading={busy}><Upload className="h-3.5 w-3.5" />Upload</Button>
      </CardHeader>
      <CardBody className="space-y-2">
        {s.resumes.length === 0 && <p className="text-sm text-muted-foreground">PDF or DOCX, up to 5 MB. Your primary resume is attached to applications by default.</p>}
        {s.resumes.map((r) => (
          <div key={r.id} className="flex items-center justify-between gap-2 rounded-md border px-3 py-2">
            <div className="flex min-w-0 items-center gap-2"><FileText className="h-4 w-4 shrink-0 text-muted-foreground" /><div className="min-w-0"><div className="truncate text-sm font-medium">{r.label}{r.isPrimary && <Badge tone="success" className="ml-2">Primary</Badge>}</div><div className="text-xs text-muted-foreground">{(r.sizeBytes / 1024).toFixed(0)} KB · {fmtDate(r.createdAt)}</div></div></div>
            <div className="flex shrink-0 gap-1">
              <Button asChild size="sm" variant="ghost"><a href={api.url(`/resumes/${r.id}/file`)}>Download</a></Button>
              {!r.isPrimary && <Button size="icon" variant="ghost" aria-label="Make primary" onClick={() => primary.mutate(r.id)}><Star className="h-4 w-4" /></Button>}
              <Button
                size="icon"
                variant="ghost"
                aria-label="Delete resume"
                onClick={async () => {
                  const ok = await confirmDialog({
                    title: 'Delete resume?',
                    description: 'This resume will be permanently removed. Ongoing applications referencing it will be affected.',
                    confirmLabel: 'Delete resume',
                    tone: 'danger',
                  });
                  if (ok) del.mutate(r.id);
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ))}
      </CardBody>
    </Card>
  );
}

export default function StudentProfile() {
  const { data, isLoading, error, refetch } = useGet<{ student: Student }>('/students/me');
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  return (
    <>
      <PageHeader title="Profile & resume" description="Keep this current. Your TPO verifies it before you can apply to on-campus drives." />
      {isLoading || !data ? <Skeleton className="h-96" /> : (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <ProfileForm s={data.student} />
          <div className="space-y-4"><Skills s={data.student} /><Resumes s={data.student} /><Certifications s={data.student} /></div>
        </div>
      )}
    </>
  );
}
