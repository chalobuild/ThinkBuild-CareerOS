import { Bookmark, Flag, MessageSquare, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, Skeleton, StatusBadge } from '@/components/ui/card';
import { Modal } from '@/components/ui/dialog';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Pagination } from '@/components/ui/table';
import { useAct, useGet } from '@/hooks/useApi';
import { api, type Paged } from '@/lib/api';
import { fmtDate, fmtDateTime, titleCase } from '@/lib/utils';
import { confirmDialog, promptDialog } from '@/store/dialog';
import { useAuth } from '@/store/auth';
import { toast } from '@/store/toast';

// ── Announcements ──
interface Ann { id: string; title: string; body: string; pinned: boolean; createdAt: string; collegeId: string | null }
export function AnnouncementsPage({ manage, platform }: { manage?: boolean; platform?: boolean }) {
  const { data, isLoading, error, refetch } = useGet<{ announcements: Ann[] }>('/announcements');
  const [open, setOpen] = useState(false); const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [pinned, setPinned] = useState(false);
  const create = useAct(() => platform ? api.post('/admin/announcements', { title, body }) : api.post('/announcements', { title, body, pinned }), { success: 'Published', invalidate: ['/announcements'], onSuccess: () => { setOpen(false); setTitle(''); setBody(''); } });
  const del = useAct((id: string) => api.del(`/announcements/${id}`), { success: 'Removed', invalidate: ['/announcements'] });
  return (
    <>
      <PageHeader title="Announcements" description="Updates from your placement cell and the platform." actions={manage && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New announcement</Button>} />
      {error ? <ErrorState error={error} onRetry={refetch} /> : isLoading ? <Skeleton className="h-32" /> : !data?.announcements.length ? <EmptyState title="No announcements yet" /> : (
        <div className="space-y-3">{data.announcements.map((a) => (
          <Card key={a.id}><CardBody><div className="flex items-start justify-between gap-2"><div><div className="font-medium">{a.title} {a.pinned && <Badge tone="accent">Pinned</Badge>} {!a.collegeId && <Badge>Platform</Badge>}</div><p className="mt-1 whitespace-pre-line text-sm">{a.body}</p><div className="mt-1 text-xs text-muted-foreground">{fmtDate(a.createdAt)}</div></div>
            {manage && !platform && a.collegeId && (
              <Button
                size="icon"
                variant="ghost"
                aria-label="Delete"
                onClick={async () => {
                  const ok = await confirmDialog({
                    title: 'Delete announcement?',
                    description: 'This will remove the announcement for all students and staff.',
                    confirmLabel: 'Delete announcement',
                    tone: 'danger',
                  });
                  if (ok) del.mutate(a.id);
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            )}</div></CardBody></Card>
        ))}</div>
      )}
      {open && <Modal open onOpenChange={setOpen} title="New announcement"><div className="space-y-3"><Field label="Title"><Input value={title} onChange={(e) => setTitle(e.target.value)} /></Field><Field label="Message"><Textarea value={body} onChange={(e) => setBody(e.target.value)} /></Field>
        {!platform && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />Pin to top</label>}
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={create.isPending} disabled={title.length < 3 || body.length < 3} onClick={() => create.mutate()}>Publish</Button></div></div></Modal>}
    </>
  );
}

// ── Learning resources ──
export function ResourcesPage({ manage }: { manage?: boolean }) {
  const { data, isLoading } = useGet<{ resources: { id: string; title: string; description?: string; url?: string; category: string }[] }>('/resources');
  const [open, setOpen] = useState(false); const [f, setF] = useState({ title: '', url: '', category: 'Aptitude', description: '' });
  const create = useAct(() => api.post('/resources', f), { success: 'Resource added', invalidate: ['/resources'], onSuccess: () => setOpen(false) });
  const del = useAct((id: string) => api.del(`/resources/${id}`), { success: 'Removed', invalidate: ['/resources'] });
  const cats = [...new Set(data?.resources.map((r) => r.category))];
  return (
    <>
      <PageHeader title="Learning resources" description="Study material curated by your placement cell." actions={manage && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add resource</Button>} />
      {isLoading ? <Skeleton className="h-32" /> : !data?.resources.length ? <EmptyState title="No resources yet" description={manage ? 'Add practice sets, guides and links for your students.' : 'Your placement cell has not added any resources yet.'} /> : cats.map((c) => (
        <div key={c} className="mb-5"><h2 className="mb-2">{c}</h2><div className="grid gap-3 md:grid-cols-2">{data.resources.filter((r) => r.category === c).map((r) => (
          <Card key={r.id}><CardBody className="flex items-start justify-between gap-2"><div><a className="font-medium hover:text-accent" href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a>{r.description && <p className="text-sm text-muted-foreground">{r.description}</p>}</div>{manage && <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => del.mutate(r.id)}><Trash2 className="h-4 w-4" /></Button>}</CardBody></Card>
        ))}</div></div>
      ))}
      {open && <Modal open onOpenChange={setOpen} title="Add resource"><div className="space-y-3"><Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><Field label="Link"><Input placeholder="https://" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} /></Field><Field label="Category"><Input value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /></Field><Field label="Description"><Textarea value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={create.isPending} disabled={f.title.length < 3 || !f.url} onClick={() => create.mutate()}>Add</Button></div></div></Modal>}
    </>
  );
}

// ── Drives ──
interface Drive { id: string; title: string; companyName: string; venue?: string; scheduledAt: string; rounds: string[]; status: string }
export function DrivesPage({ manage }: { manage?: boolean }) {
  const { data, isLoading, error, refetch } = useGet<{ drives: Drive[] }>('/drives');
  const [open, setOpen] = useState(false); const [f, setF] = useState({ title: '', companyName: '', venue: '', scheduledAt: '', rounds: '' });
  const create = useAct(() => api.post('/drives', { ...f, venue: f.venue || undefined, scheduledAt: new Date(f.scheduledAt).toISOString(), rounds: f.rounds.split(',').map((r) => r.trim()).filter(Boolean) }), { success: 'Drive scheduled and students notified', invalidate: ['/drives', '/analytics'], onSuccess: () => setOpen(false) });
  const setStatus = useAct((v: { id: string; status: string }) => api.patch(`/drives/${v.id}`, { status: v.status }), { success: 'Drive updated', invalidate: ['/drives'] });
  return (
    <>
      <PageHeader title={manage ? 'Placement drives' : 'Drives & updates'} description="Company visits and selection rounds on campus." actions={manage && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Schedule drive</Button>} />
      {error ? <ErrorState error={error} onRetry={refetch} /> : isLoading ? <Skeleton className="h-32" /> : !data?.drives.length ? <EmptyState title="No drives scheduled" /> : (
        <div className="space-y-3">{data.drives.map((d) => (
          <Card key={d.id}><CardBody className="flex flex-wrap items-center justify-between gap-3"><div><div className="font-medium">{d.companyName} <span className="font-normal text-muted-foreground">· {d.title}</span></div><div className="text-sm text-muted-foreground">{fmtDateTime(d.scheduledAt)}{d.venue ? ` · ${d.venue}` : ''}</div>{!!d.rounds.length && <div className="mt-1.5 flex gap-1">{d.rounds.map((r) => <Badge key={r}>{r}</Badge>)}</div>}</div>
            <div className="flex items-center gap-2">{manage ? <Select className="h-8 w-36" value={d.status} onChange={(e) => setStatus.mutate({ id: d.id, status: e.target.value })} aria-label="Drive status">{['SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}</Select> : <StatusBadge status={d.status} />}</div></CardBody></Card>
        ))}</div>
      )}
      {manage && open && <Modal open onOpenChange={setOpen} title="Schedule a drive"><div className="space-y-3"><Field label="Company"><Input value={f.companyName} onChange={(e) => setF({ ...f, companyName: e.target.value })} /></Field><Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><Field label="Date & time"><Input type="datetime-local" value={f.scheduledAt} onChange={(e) => setF({ ...f, scheduledAt: e.target.value })} /></Field><Field label="Venue"><Input value={f.venue} onChange={(e) => setF({ ...f, venue: e.target.value })} /></Field><Field label="Rounds" hint="Comma separated, e.g. Aptitude, Technical, HR"><Input value={f.rounds} onChange={(e) => setF({ ...f, rounds: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={create.isPending} disabled={!f.title || !f.companyName || !f.scheduledAt} onClick={() => create.mutate()}>Schedule</Button></div></div></Modal>}
    </>
  );
}

export function UpdatesPage() {
  return (<><DrivesPage /><div className="mt-8"><AnnouncementsPage /></div></>);
}

// ── Community ──
interface Post { id: string; kind: string; title: string; body: string; tags: string[]; createdAt: string; bookmarked: boolean; author: { name: string; role: string }; _count: { comments: number }; authorId?: string }
interface PostFull extends Post { comments: { id: string; body: string; createdAt: string; author: { name: string } }[] }

function PostDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data } = useGet<{ post: PostFull }>(`/community/posts/${id}`);
  const [c, setC] = useState('');
  const comment = useAct(() => api.post(`/community/posts/${id}/comments`, { body: c }), { invalidate: [`/community/posts/${id}`, '/community/posts'], onSuccess: () => setC('') });
  const report = useAct((reason: string) => api.post('/community/reports', { postId: id, reason }), { success: 'Reported. A moderator will review it.' });
  return (
    <Modal open onOpenChange={(o) => !o && onClose()} title={data?.post.title ?? 'Loading…'} className="max-w-2xl">
      {!data ? <Skeleton className="h-40" /> : (<>
        <div className="mb-2 text-xs text-muted-foreground">{data.post.author.name} · {fmtDate(data.post.createdAt)}</div>
        <p className="whitespace-pre-line text-sm">{data.post.body}</p>
        <div className="mt-4 border-t pt-3"><h2 className="mb-2 text-sm">Comments ({data.post.comments.length})</h2>
          <div className="space-y-2">{data.post.comments.map((x) => <div key={x.id} className="rounded-md bg-muted/60 px-3 py-2 text-sm"><span className="font-medium">{x.author.name}</span> <span className="text-xs text-muted-foreground">{fmtDate(x.createdAt)}</span><div>{x.body}</div></div>)}</div>
          <div className="mt-3 flex gap-2"><Input value={c} onChange={(e) => setC(e.target.value)} placeholder="Add a comment" aria-label="Comment" /><Button disabled={!c.trim()} loading={comment.isPending} onClick={() => comment.mutate()}>Post</Button></div>
          <button
            type="button"
            className="mt-3 flex items-center gap-1 text-xs text-muted-foreground hover:text-danger"
            onClick={async () => {
              const r = await promptDialog({
                title: 'Report post to moderation',
                description: 'Please describe the policy violation or reason for reporting.',
                label: 'Reason for report',
                placeholder: 'e.g. Inappropriate content, spam, or harassment...',
                confirmLabel: 'Submit report',
                tone: 'danger',
              });
              if (r !== null) {
                if (r.trim().length >= 5) {
                  report.mutate(r.trim());
                } else {
                  toast.error('Please give a reason of at least 5 characters');
                }
              }
            }}
          >
            <Flag className="h-3 w-3" />Report this post
          </button>
        </div></>)}
    </Modal>
  );
}

export function CommunityPage() {
  const { user } = useAuth();
  const [kind, setKind] = useState(''); const [q, setQ] = useState(''); const [saved, setSaved] = useState(false); const [page, setPage] = useState(1); const [view, setView] = useState<string | null>(null); const [open, setOpen] = useState(false);
  const { data, isLoading, error, refetch } = useGet<Paged<Post>>('/community/posts', { kind, q, page, bookmarked: saved ? 'true' : undefined }, { keepPrevious: true });
  const reports = useGet<{ reports: { id: string; reason: string; post?: { id: string; title: string }; comment?: { id: string; body: string } }[] }>('/community/moderation/reports', undefined, { enabled: user?.role === 'TPO' });
  const [f, setF] = useState({ kind: 'BLOG', title: '', body: '', tags: '' });
  const create = useAct(() => api.post('/community/posts', { ...f, tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean) }), { success: 'Published', invalidate: ['/community/posts'], onSuccess: () => { setOpen(false); setF({ kind: 'BLOG', title: '', body: '', tags: '' }); } });
  const mark = useAct((id: string) => api.post(`/community/posts/${id}/bookmark`), { invalidate: ['/community/posts'] });
  const mod = useAct((v: { id: string; action: string }) => api.patch(`/community/moderation/reports/${v.id}`, { action: v.action }), { success: 'Done', invalidate: ['/community'] });
  return (
    <>
      <PageHeader title="Community" description="Blogs, study material, shared jobs and questions from your campus." actions={user?.role !== 'SUPER_ADMIN' && <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New post</Button>} />
      {!!reports.data?.reports.length && (
        <Card className="mb-4 border-warning/40"><CardBody><h2 className="mb-2">Reported content ({reports.data.reports.length})</h2>{reports.data.reports.map((r) => <div key={r.id} className="flex items-center justify-between gap-2 border-t py-2 text-sm first:border-0"><div><div className="font-medium">{r.post?.title ?? r.comment?.body}</div><div className="text-xs text-muted-foreground">Reason: {r.reason}</div></div><div className="flex gap-1"><Button size="sm" variant="secondary" onClick={() => mod.mutate({ id: r.id, action: 'DISMISS' })}>Dismiss</Button><Button size="sm" variant="danger" onClick={() => mod.mutate({ id: r.id, action: 'REMOVE' })}>Remove</Button></div></div>)}</CardBody></Card>
      )}
      <div className="mb-4 flex flex-wrap gap-2"><Input className="max-w-xs" placeholder="Search posts" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} aria-label="Search posts" />
        <Select className="w-44" value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }} aria-label="Post type"><option value="">All types</option><option value="BLOG">Blogs</option><option value="STUDY_MATERIAL">Study material</option><option value="JOB_SHARE">Shared jobs</option><option value="QUESTION">Questions</option></Select>
        <label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />Saved only</label></div>
      {error ? <ErrorState error={error} onRetry={refetch} /> : isLoading ? <Skeleton className="h-40" /> : !data?.data.length ? <EmptyState title="Nothing here yet" description="Start the conversation with a question or something you learned." action={user?.role !== 'SUPER_ADMIN' && <Button onClick={() => setOpen(true)}>Write a post</Button>} /> : (
        <div className="space-y-3">{data.data.map((p) => (
          <Card key={p.id}><CardBody><div className="flex items-start justify-between gap-2"><div className="min-w-0"><button className="text-left font-medium hover:text-accent" onClick={() => setView(p.id)}>{p.title}</button><div className="text-xs text-muted-foreground">{p.author.name} · {titleCase(p.author.role)} · {fmtDate(p.createdAt)}</div><p className="mt-1 line-clamp-2 text-sm">{p.body}</p><div className="mt-2 flex flex-wrap items-center gap-1.5"><Badge tone="accent">{titleCase(p.kind)}</Badge>{p.tags.map((t) => <Badge key={t}>#{t}</Badge>)}<span className="flex items-center gap-1 text-xs text-muted-foreground"><MessageSquare className="h-3 w-3" />{p._count.comments}</span></div></div>
            <Button size="icon" variant="ghost" aria-label={p.bookmarked ? 'Remove bookmark' : 'Bookmark'} onClick={() => mark.mutate(p.id)}><Bookmark className={`h-4 w-4 ${p.bookmarked ? 'fill-accent text-accent' : ''}`} /></Button></div></CardBody></Card>
        ))}<Pagination meta={data.meta} onPage={setPage} /></div>
      )}
      {view && <PostDialog id={view} onClose={() => setView(null)} />}
      {open && <Modal open onOpenChange={setOpen} title="New post"><div className="space-y-3"><Field label="Type"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}><option value="BLOG">Blog</option><option value="STUDY_MATERIAL">Study material</option><option value="JOB_SHARE">Shared job</option><option value="QUESTION">Question</option></Select></Field><Field label="Title"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field><Field label="Body"><Textarea className="min-h-[140px]" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field><Field label="Tags" hint="Comma separated, up to 5"><Input value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button loading={create.isPending} disabled={f.title.length < 5 || f.body.length < 10} onClick={() => create.mutate()}>Publish</Button></div></div></Modal>}
    </>
  );
}
