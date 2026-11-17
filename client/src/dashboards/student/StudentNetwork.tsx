import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, Skeleton, StatusBadge } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Textarea } from '@/components/ui/form';
import { useAct, useGet } from '@/hooks/useApi';
import { api, type Paged } from '@/lib/api';
import { fmtDate } from '@/lib/utils';

interface Alum { id: string; graduationYear: number; currentCompany?: string; designation?: string; experienceYears: number; skills: string[]; bio?: string; linkedinUrl?: string; openToMentoring: boolean; user: { name: string } }

export function AlumniCards({ mentorsOnly, canRequest }: { mentorsOnly?: boolean; canRequest?: boolean }) {
  const [q, setQ] = useState(''); const [pick, setPick] = useState<Alum | null>(null);
  const { data, isLoading, error, refetch } = useGet<Paged<Alum>>('/alumni/directory', { q, mentorsOnly: mentorsOnly ? 'true' : undefined });
  const [topic, setTopic] = useState(''); const [message, setMessage] = useState('');
  const req = useAct(() => api.post('/alumni/mentorship', { alumniId: pick!.id, topic, message }), { success: 'Request sent', invalidate: ['/alumni/mentorship'], onSuccess: () => { setPick(null); setTopic(''); setMessage(''); } });
  return (
    <>
      <Input className="mb-3 max-w-sm" placeholder="Search by name, company or role" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search alumni" />
      {error ? <ErrorState error={error} onRetry={refetch} /> : isLoading ? <Skeleton className="h-32" /> : !data?.data.length ? <EmptyState title="No alumni found" description="Verified alumni from your college appear here." /> : (
        <div className="grid gap-3 md:grid-cols-2">
          {data.data.map((a) => (
            <Card key={a.id}><CardBody>
              <div className="flex items-start justify-between gap-2"><div><div className="font-medium">{a.user.name}</div><div className="text-sm text-muted-foreground">{a.designation}{a.currentCompany ? ` at ${a.currentCompany}` : ''} · Class of {a.graduationYear}</div></div>{a.openToMentoring && <Badge tone="success">Mentoring</Badge>}</div>
              {a.bio && <p className="mt-2 line-clamp-2 text-sm">{a.bio}</p>}
              <div className="mt-2 flex flex-wrap gap-1">{a.skills.slice(0, 5).map((s) => <Badge key={s} tone="accent">{s}</Badge>)}</div>
              {canRequest && a.openToMentoring && <Button size="sm" className="mt-3" onClick={() => setPick(a)}>Request mentorship</Button>}
            </CardBody></Card>
          ))}
        </div>
      )}
      {pick && (
        <Modal open onOpenChange={() => setPick(null)} title={`Ask ${pick.user.name} for guidance`} description="Be specific. Mentors respond faster to focused requests.">
          <div className="space-y-3"><Field label="Topic"><Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Preparing for backend roles" /></Field><Field label="Message" hint="At least 20 characters"><Textarea value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
            <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setPick(null)}>Cancel</Button><Button loading={req.isPending} disabled={topic.length < 3 || message.length < 20} onClick={() => req.mutate()}>Send request</Button></div></div>
        </Modal>
      )}
    </>
  );
}

export function ReferralList() {
  const { data, isLoading } = useGet<{ referrals: { id: string; company: string; role: string; details: string; applyUrl?: string; createdAt: string; alumni: { user: { name: string } } }[] }>('/alumni/referrals');
  if (isLoading) return <Skeleton className="h-24" />;
  if (!data?.referrals.length) return <EmptyState title="No referrals open" description="Alumni post referral opportunities here." />;
  return <div className="space-y-3">{data.referrals.map((r) => (
    <Card key={r.id}><CardBody><div className="font-medium">{r.role} at {r.company}</div><p className="mt-1 text-sm">{r.details}</p><div className="mt-2 flex items-center justify-between text-xs text-muted-foreground"><span>Posted by {r.alumni.user.name} · {fmtDate(r.createdAt)}</span>{r.applyUrl && <a className="font-medium text-accent" href={r.applyUrl} target="_blank" rel="noopener noreferrer">Open link</a>}</div></CardBody></Card>
  ))}</div>;
}

export default function StudentNetwork() {
  const mine = useGet<{ requests: { id: string; topic: string; status: string; response?: string; alumni: { user: { name: string } } }[] }>('/alumni/mentorship/mine');
  return (
    <>
      <PageHeader title="Mentors & referrals" description="Learn from alumni of your college." />
      {!!mine.data?.requests.length && (
        <Card className="mb-5"><CardBody className="space-y-2"><h2>Your requests</h2>{mine.data.requests.map((r) => <div key={r.id} className="flex items-start justify-between gap-2 text-sm"><div><span className="font-medium">{r.alumni.user.name}</span> · {r.topic}{r.response && <div className="text-muted-foreground">“{r.response}”</div>}</div><StatusBadge status={r.status} /></div>)}</CardBody></Card>
      )}
      <h2 className="mb-2">Mentors</h2><AlumniCards mentorsOnly canRequest />
      <h2 className="mb-2 mt-6">Referral opportunities</h2><ReferralList />
    </>
  );
}
