import { Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader } from '@/components/ui/card';
import { PageHeader } from '@/components/ui/feedback';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { useAct, useGet } from '@/hooks/useApi';
import { api } from '@/lib/api';

type Tool = 'resume' | 'match' | 'gap' | 'career' | 'interview' | 'jobs';
const TOOLS: { key: Tool; label: string }[] = [
  { key: 'resume', label: 'Resume review' }, { key: 'match', label: 'Job match' }, { key: 'gap', label: 'Skill gap' },
  { key: 'career', label: 'Career paths' }, { key: 'interview', label: 'Interview prep' }, { key: 'jobs', label: 'Job picks' },
];

const List = ({ title, items, tone }: { title: string; items?: string[]; tone?: 'success' | 'warning' | 'accent' }) => items?.length ? (
  <div className="mt-3"><div className="mb-1 text-sm font-medium">{title}</div><ul className="space-y-1 text-sm">{items.map((i, k) => <li key={k} className="flex gap-2"><Badge tone={tone ?? 'neutral'} className="mt-0.5 h-4 shrink-0 px-1">•</Badge>{i}</li>)}</ul></div>
) : null;

function Tools() {
  const [tool, setTool] = useState<Tool>('resume');
  const [text, setText] = useState(''); const [text2, setText2] = useState('');
  const [opp, setOpp] = useState('');
  const opps = useGet<{ data: { id: string; title: string; companyName: string }[] }>('/opportunities', { pageSize: 50 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const run = useAct<void, any>(() => {
    switch (tool) {
      case 'resume': return api.post('/ai/resume-analysis', { targetRole: text || undefined });
      case 'match': return api.post('/ai/jd-match', opp ? { opportunityId: opp } : { jobDescription: text });
      case 'gap': return api.post('/ai/skill-gap', { targetRole: text });
      case 'career': return api.post('/ai/career-guidance', { interests: text || undefined });
      case 'interview': return api.post('/ai/interview-prep', { role: text, level: text2 || 'Fresher' });
      default: return api.post('/ai/job-recommendations');
    }
  });
  const r = run.data;
  const hint = { resume: 'Target role (optional)', match: 'Or paste a job description', gap: 'Target role, e.g. Backend Engineer', career: 'Interests (optional)', interview: 'Role, e.g. Data Analyst', jobs: '' }[tool];
  return (
    <Card>
      <CardHeader><h2 className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-accent" />AI tools</h2></CardHeader>
      <CardBody>
        <div className="mb-4 flex flex-wrap gap-1.5">{TOOLS.map((t) => <Button key={t.key} size="sm" variant={tool === t.key ? 'subtle' : 'ghost'} onClick={() => { setTool(t.key); run.reset(); }}>{t.label}</Button>)}</div>
        <div className="space-y-3">
          {tool === 'match' && <Field label="Opportunity"><Select value={opp} onChange={(e) => setOpp(e.target.value)}><option value="">Paste a description instead</option>{opps.data?.data.map((o) => <option key={o.id} value={o.id}>{o.title} · {o.companyName}</option>)}</Select></Field>}
          {tool !== 'jobs' && (tool === 'match' ? !opp && <Textarea placeholder={hint} value={text} onChange={(e) => setText(e.target.value)} /> : <Field label={hint}><Input value={text} onChange={(e) => setText(e.target.value)} /></Field>)}
          {tool === 'interview' && <Field label="Level"><Select value={text2} onChange={(e) => setText2(e.target.value)}><option>Fresher</option><option>Intern</option><option>Junior</option></Select></Field>}
          <Button onClick={() => run.mutate()} loading={run.isPending}>Run</Button>
          {run.isPending && <p className="text-sm text-muted-foreground">Thinking. Local models can take up to a minute.</p>}
        </div>
        {r && (
          <div className="mt-5 border-t pt-4 text-sm">
            {r.score != null && <div className="mb-1 text-2xl font-semibold tabular-nums">{r.score}<span className="text-sm font-normal text-muted-foreground">/100</span></div>}
            {r.matchScore != null && <div className="mb-1 text-2xl font-semibold tabular-nums">{r.matchScore}% match</div>}
            {r.summary && <p>{r.summary}</p>}{r.advice && <p>{r.advice}</p>}
            <List title="Strengths" items={r.strengths} tone="success" /><List title="Weaknesses" items={r.weaknesses} tone="warning" /><List title="Suggestions" items={r.suggestions} tone="accent" />
            <List title="Matched skills" items={r.matchedSkills} tone="success" /><List title="Missing skills" items={r.missingSkills} tone="warning" />
            {r.learningPlan?.map((p: { skill: string; why: string; resources: string[] }) => <div key={p.skill} className="mt-3"><div className="font-medium">{p.skill}</div><div className="text-muted-foreground">{p.why}</div><List title="Resources" items={p.resources} /></div>)}
            {r.paths?.map((p: { title: string; fit: string; nextSteps: string[] }) => <div key={p.title} className="mt-3 rounded-md border p-3"><div className="font-medium">{p.title}</div><div className="text-muted-foreground">{p.fit}</div><List title="Next steps" items={p.nextSteps} /></div>)}
            {r.questions?.map((q: { question: string; type: string; hint: string }, i: number) => <div key={i} className="mt-3"><div className="font-medium">{q.question} <Badge>{q.type}</Badge></div><div className="text-muted-foreground">Hint: {q.hint}</div></div>)}
            {r.ranked?.map((x: { id: string; reason: string; job?: { title: string; companyName: string } }) => <div key={x.id} className="mt-3"><div className="font-medium">{x.job?.title} · {x.job?.companyName}</div><div className="text-muted-foreground">{x.reason}</div></div>)}
            {r.ranked && r.ranked.length === 0 && <p className="text-muted-foreground">No open opportunities to rank right now.</p>}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

function Chat() {
  const [msgs, setMsgs] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [input, setInput] = useState('');
  const send = useAct((m: typeof msgs) => api.post<{ reply: string }>('/ai/chat', { messages: m }), { onSuccess: (r) => setMsgs((p) => [...p, { role: 'assistant', content: r.reply }]) });
  const go = () => { if (!input.trim()) return; const next = [...msgs, { role: 'user' as const, content: input.trim() }]; setMsgs(next); setInput(''); send.mutate(next); };
  return (
    <Card className="flex flex-col">
      <CardHeader><h2>Career assistant</h2></CardHeader>
      <CardBody className="flex min-h-[320px] flex-1 flex-col">
        <div className="flex-1 space-y-3 overflow-y-auto" aria-live="polite">
          {msgs.length === 0 && <p className="text-sm text-muted-foreground">Ask about resumes, interviews, what to learn next, or how to approach a company.</p>}
          {msgs.map((m, i) => <div key={i} className={m.role === 'user' ? 'ml-8 rounded-lg bg-accent-soft px-3 py-2 text-sm' : 'mr-8 whitespace-pre-line rounded-lg bg-muted px-3 py-2 text-sm'}>{m.content}</div>)}
          {send.isPending && <div className="text-sm text-muted-foreground">Thinking…</div>}
        </div>
        <div className="mt-3 flex gap-2"><Input value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && go()} placeholder="Ask anything about your career" aria-label="Message" /><Button size="icon" onClick={go} aria-label="Send" loading={send.isPending}><Send className="h-4 w-4" /></Button></div>
      </CardBody>
    </Card>
  );
}

export default function StudentAI() {
  const status = useGet<{ available: boolean }>('/ai/status');
  return (
    <>
      <PageHeader title="AI assistant" description="Optional tools that review your resume and plan your next steps." />
      {status.data && !status.data.available && <div className="mb-4 rounded-lg border border-warning/30 bg-warning-soft p-3 text-sm text-warning">The AI service is offline right now. Everything else in CareerOS still works, and these tools will return when it's back.</div>}
      <div className="grid gap-4 lg:grid-cols-2"><Tools /><Chat /></div>
    </>
  );
}
