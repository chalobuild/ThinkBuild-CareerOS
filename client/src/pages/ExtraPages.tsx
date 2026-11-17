import { Check, MapPin, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, Skeleton, StatusBadge } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { EmptyState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Textarea } from '@/components/ui/form';
import { Table, TableSkeleton, Td, Th } from '@/components/ui/table';
import { useAct, useGet } from '@/hooks/useApi';
import { api } from '@/lib/api';
import { fmtDateTime, fmtInr, fmtDate } from '@/lib/utils';
import { confirmDialog } from '@/store/dialog';
import { homePath, useAuth } from '@/store/auth';

// ── Events ──
export function EventsPage() {
  const { user } = useAuth(); const canHost = user?.role === 'TPO' || user?.role === 'ALUMNI';
  const { data, isLoading } = useGet<{ events: { id: string; title: string; description: string; startsAt: string; venue?: string; link?: string; authorId: string; going: boolean; _count: { rsvps: number } }[] }>('/events');
  const [open, setOpen] = useState(false); const [f, setF] = useState({ title: '', description: '', startsAt: '', venue: '', link: '' });
  const create = useAct(() => api.post('/events', { ...f, startsAt: new Date(f.startsAt).toISOString(), venue: f.venue || undefined, link: f.link || undefined }), { success: 'Event published', invalidate: ['/events'], onSuccess: () => { setOpen(false); setF({ title: '', description: '', startsAt: '', venue: '', link: '' }); } });
  const rsvp = useAct((id: string) => api.post(`/events/${id}/rsvp`), { invalidate: ['/events'] });
  const del = useAct((id: string) => api.del(`/events/${id}`), { success: 'Event removed', invalidate: ['/events'] });
  return (
    <>
      <PageHeader title="Events" description="Talks, workshops and alumni meetups at your college." actions={canHost && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Host an event</Button>} />
      {isLoading ? <Skeleton className="h-32" /> : !data?.events.length ? <EmptyState title="No upcoming events" description={canHost ? 'Host a talk or workshop and your campus gets notified.' : 'Events from your placement cell and alumni will appear here.'} /> : (
        <div className="space-y-3">{data.events.map((e) => (
          <Card key={e.id}><CardBody className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="font-medium">{e.title}</div><div className="text-sm text-muted-foreground">{fmtDateTime(e.startsAt)}{e.venue && <> · <MapPin className="inline h-3 w-3" /> {e.venue}</>}</div><p className="mt-1 text-sm">{e.description}</p>{e.link && <a className="text-sm text-accent" href={e.link} target="_blank" rel="noopener noreferrer">Event link</a>}</div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">{e._count.rsvps} going</span>
              <Button size="sm" variant={e.going ? 'subtle' : 'primary'} onClick={() => rsvp.mutate(e.id)}>
                {e.going ? <><Check className="h-3.5 w-3.5" />Going</> : 'RSVP'}
              </Button>
              {(user?.role === 'TPO' || e.authorId === user?.id) && (
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Delete event"
                  onClick={async () => {
                    const ok = await confirmDialog({
                      title: 'Delete event?',
                      description: 'This event will be cancelled and attendees will no longer see it.',
                      confirmLabel: 'Delete event',
                      tone: 'danger',
                    });
                    if (ok) del.mutate(e.id);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div></CardBody></Card>
        ))}</div>
      )}
      {open && <Modal open onOpenChange={setOpen} title="Host an event"><div className="space-y-3"><Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><Field label="Description"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field><Field label="Date & time"><Input type="datetime-local" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></Field><div className="grid grid-cols-2 gap-3"><Field label="Venue"><Input value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} /></Field><Field label="Link"><Input placeholder="https://" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} /></Field></div>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={create.isPending} disabled={f.title.length < 3 || f.description.length < 10 || !f.startsAt} onClick={() => create.mutate()}>Publish</Button></div></div></Modal>}
    </>
  );
}

// ── Notification deep-link resolver: maps role-agnostic links to the right dashboard route ──
export function LinkRedirect({ to }: { to: 'events' | 'announcements' | 'applicants' | 'opportunities' | 'network' }) {
  const { user } = useAuth(); const { id } = useParams();
  if (!user) return <Navigate to="/login" replace />;
  const base = homePath(user.role);
  const map = {
    events: `${base}/events`, announcements: user.role === 'STUDENT' ? '/student/drives' : user.role === 'TPO' ? '/tpo/announcements' : user.role === 'SUPER_ADMIN' ? '/admin/announcements' : '/alumni/updates',
    applicants: id ? `${base}/opportunities/${id}/applicants` : `${base}/opportunities`, opportunities: `${base}/opportunities`, network: '/student/network',
  } as const;
  return <Navigate to={map[to]} replace />;
}

// ── TPO: settings, departments, subscription ──
export function TpoSettings() {
  const { data, isLoading } = useGet<{ name: string; code: string; config: { allowPlacedToApply?: boolean; placementSeasonLabel?: string; contactEmail?: string }; studentCount: number; subscription?: { status: string; endsAt?: string; plan: { name: string; maxStudents: number; priceInr: number } } }>('/tpo/settings');
  const deps = useGet<{ departments: { id: string; name: string; code: string; _count: { students: number } }[] }>('/tpo/departments');
  const [cfg, setCfg] = useState({ allowPlacedToApply: false, placementSeasonLabel: '', contactEmail: '' });
  useEffect(() => { if (data) setCfg({ allowPlacedToApply: !!data.config.allowPlacedToApply, placementSeasonLabel: data.config.placementSeasonLabel ?? '', contactEmail: data.config.contactEmail ?? '' }); }, [data]);
  const save = useAct(() => api.patch('/tpo/settings', cfg), { success: 'Settings saved', invalidate: ['/tpo/settings'] });
  const [d, setD] = useState({ name: '', code: '' });
  const add = useAct(() => api.post('/tpo/departments', d), { success: 'Department added', invalidate: ['/tpo/departments', '/public'], onSuccess: () => setD({ name: '', code: '' }) });
  return (
    <>
      <PageHeader title="College settings" description={data ? `${data.name} · code ${data.code}` : undefined} />
      {isLoading ? <Skeleton className="h-64" /> : (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card><CardHeader><h2>Placement rules</h2></CardHeader><CardBody className="space-y-4">
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={cfg.allowPlacedToApply} onChange={(e) => setCfg({ ...cfg, allowPlacedToApply: e.target.checked })} /><span><span className="font-medium">Allow placed students to apply for more drives</span><br /><span className="text-muted-foreground">When off, students who are already placed cannot apply to further on-campus opportunities.</span></span></label>
            <Field label="Placement season label"><Input value={cfg.placementSeasonLabel} onChange={(e) => setCfg({ ...cfg, placementSeasonLabel: e.target.value })} placeholder="2026-27" /></Field>
            <Field label="Placement cell contact email"><Input type="email" value={cfg.contactEmail} onChange={(e) => setCfg({ ...cfg, contactEmail: e.target.value })} /></Field>
            <Button loading={save.isPending} onClick={() => save.mutate()}>Save settings</Button></CardBody></Card>
          <div className="space-y-4">
            <Card><CardHeader><h2>Subscription</h2>{data?.subscription && <StatusBadge status={data.subscription.status} />}</CardHeader><CardBody className="text-sm">{data?.subscription ? (<><div className="font-medium">{data.subscription.plan.name} plan · {fmtInr(data.subscription.plan.priceInr)}</div><div className="text-muted-foreground">{data.studentCount.toLocaleString('en-IN')} of {data.subscription.plan.maxStudents.toLocaleString('en-IN')} students · renews {fmtDate(data.subscription.endsAt)}</div></>) : <p className="text-muted-foreground">No plan assigned yet. Contact the CareerOS team.</p>}</CardBody></Card>
            <Card><CardHeader><h2>Departments</h2></CardHeader><CardBody>
              <ul className="mb-3 divide-y text-sm">{deps.data?.departments.map((x) => <li key={x.id} className="flex justify-between py-1.5"><span>{x.name} <Badge>{x.code}</Badge></span><span className="text-muted-foreground">{x._count.students} students</span></li>)}</ul>
              <div className="flex gap-2"><Input placeholder="Department name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} aria-label="Department name" /><Input className="w-24" placeholder="Code" value={d.code} onChange={(e) => setD({ ...d, code: e.target.value })} aria-label="Department code" /><Button disabled={d.name.length < 2 || d.code.length < 2} loading={add.isPending} onClick={() => add.mutate()}>Add</Button></div></CardBody></Card>
          </div>
        </div>
      )}
    </>
  );
}

// ── Admin: permissions matrix, system settings, payments ledger ──
export function AdminPermissions() {
  const { data, isLoading } = useGet<{ permissions: Record<string, string | boolean>[] }>('/admin/permissions');
  const roles = ['STUDENT', 'TPO', 'RECRUITER', 'ALUMNI', 'SUPER_ADMIN'];
  const cell = (v: string | boolean) => v === true ? <Check className="h-4 w-4 text-success" aria-label="Allowed" /> : v === false ? <span className="text-muted-foreground/50" aria-label="Not allowed">—</span> : <span className="text-xs">{v}</span>;
  return (
    <>
      <PageHeader title="Roles & permissions" description="What each role can do. These rules are enforced on the server for every request." />
      {isLoading ? <TableSkeleton cols={6} /> : <Table><thead><tr><Th>Capability</Th>{roles.map((r) => <Th key={r}>{r.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase())}</Th>)}</tr></thead><tbody>{data?.permissions.map((p) => <tr key={String(p.area)}><Td className="font-medium">{p.area}</Td>{roles.map((r) => <Td key={r}>{cell(p[r])}</Td>)}</tr>)}</tbody></Table>}
    </>
  );
}

export function AdminSettings() {
  const { data, isLoading } = useGet<{ settings: { maintenanceMode: boolean; allowRecruiterSignups: boolean; allowAlumniSignups: boolean; supportEmail: string } }>('/admin/settings');
  const [s, setS] = useState({ maintenanceMode: false, allowRecruiterSignups: true, allowAlumniSignups: true, supportEmail: '' });
  useEffect(() => { if (data) setS(data.settings); }, [data]);
  const save = useAct(() => api.put('/admin/settings', s), { success: 'System settings saved', invalidate: ['/admin/settings'] });
  const Toggle = ({ k, label, hint }: { k: 'maintenanceMode' | 'allowRecruiterSignups' | 'allowAlumniSignups'; label: string; hint: string }) => <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={s[k]} onChange={(e) => setS({ ...s, [k]: e.target.checked })} /><span><span className="font-medium">{label}</span><br /><span className="text-muted-foreground">{hint}</span></span></label>;
  return (
    <>
      <PageHeader title="System configuration" description="Platform-wide switches." />
      {isLoading ? <Skeleton className="h-48" /> : <Card className="max-w-xl"><CardBody className="space-y-4"><Toggle k="maintenanceMode" label="Maintenance mode" hint="Blocks the app for everyone except sign-in and admin tools." /><Toggle k="allowRecruiterSignups" label="Allow recruiter sign-ups" hint="Turn off to pause new recruiter registrations." /><Toggle k="allowAlumniSignups" label="Allow alumni sign-ups" hint="Turn off to pause new alumni registrations." /><Field label="Support email"><Input type="email" value={s.supportEmail} onChange={(e) => setS({ ...s, supportEmail: e.target.value })} /></Field><Button loading={save.isPending} onClick={() => save.mutate()}>Save configuration</Button></CardBody></Card>}
    </>
  );
}

export function PaymentsLedger() {
  const { data, isLoading } = useGet<{ data: { id: string; amountInr: number; status: string; reference?: string; paidAt?: string; createdAt: string; subscription: { college: { name: string }; plan: { name: string } } }[] }>('/admin/payments');
  if (isLoading) return <TableSkeleton cols={5} rows={3} />;
  if (!data?.data.length) return <EmptyState title="No payments recorded" description="Record a payment from a college's subscription on the Colleges page." />;
  return <Table><thead><tr><Th>Date</Th><Th>College</Th><Th>Plan</Th><Th>Amount</Th><Th>Reference</Th><Th>Status</Th></tr></thead><tbody>{data.data.map((p) => <tr key={p.id}><Td>{fmtDate(p.paidAt ?? p.createdAt)}</Td><Td>{p.subscription.college.name}</Td><Td>{p.subscription.plan.name}</Td><Td className="tabular-nums">{fmtInr(p.amountInr)}</Td><Td className="text-xs">{p.reference ?? '—'}</Td><Td><StatusBadge status={p.status} /></Td></tr>)}</tbody></Table>;
}
