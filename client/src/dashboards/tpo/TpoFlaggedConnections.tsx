import { useMemo, useState } from 'react';
import { cn } from '@/lib/utils';

type FlagSeverity = 'High' | 'Medium' | 'Low';
type FlagStatus = 'open' | 'resolved';
type ResolutionAction = 'Suspended alumnus chat access' | 'Sent warning' | 'Dismissed flag';

interface TranscriptLine {
  speaker: string;
  text: string;
  isFlagged?: boolean;
}

interface FlaggedConnectionItem {
  id: string;
  reason: string;
  source: string;
  severity: FlagSeverity;
  raised: string;
  status: FlagStatus;
  studentLabel: string;
  alumnusLabel: string;
  priorFlags: number;
  requestPurpose: string;
  transcript: TranscriptLine[];
  resolutionNote?: string;
  resolutionAction?: ResolutionAction;
}

const INITIAL_FLAGS: FlaggedConnectionItem[] = [
  {
    id: 'flag-1',
    reason: 'Asked for payment',
    source: 'Auto-flag',
    severity: 'High',
    raised: '20 min ago',
    status: 'open',
    studentLabel: 'Atharva K. (2025)',
    alumnusLabel: 'Sample Person (2020)',
    priorFlags: 0,
    requestPurpose: 'Referral advice',
    transcript: [
      { speaker: 'Alumnus', text: 'I can arrange a referral for you.' },
      {
        speaker: 'Alumnus',
        text: 'Send me a fee first and I will submit it.',
        isFlagged: true,
      },
      { speaker: 'Student', text: 'I am not comfortable with that.' },
    ],
  },
  {
    id: 'flag-2',
    reason: 'Off-platform contact pressure',
    source: 'Student report',
    severity: 'Medium',
    raised: '2 h ago',
    status: 'open',
    studentLabel: 'Meera R. (2026)',
    alumnusLabel: 'Sample Alumni (2021)',
    priorFlags: 0,
    requestPurpose: 'Interview prep',
    transcript: [
      { speaker: 'Student', text: 'Can we keep our prep notes on CareerOS?' },
      {
        speaker: 'Alumnus',
        text: 'Message me on my personal number instead, do not use this app.',
        isFlagged: true,
      },
      { speaker: 'Student', text: 'I prefer staying on the placement platform.' },
    ],
  },
  {
    id: 'flag-3',
    reason: 'Abusive language',
    source: 'Alumni report',
    severity: 'Medium',
    raised: 'Yesterday',
    status: 'open',
    studentLabel: 'Sample Student (2025)',
    alumnusLabel: 'Priya N. (2022)',
    priorFlags: 1,
    requestPurpose: 'Resume review',
    transcript: [
      { speaker: 'Alumnus', text: 'I cannot review resumes until next week.' },
      {
        speaker: 'Student',
        text: 'Why even accept if you are going to waste my time?',
        isFlagged: true,
      },
      { speaker: 'Alumnus', text: 'Reporting this conversation to the placement cell.' },
    ],
  },
];

export default function TpoFlaggedConnections() {
  const [flags, setFlags] = useState<FlaggedConnectionItem[]>(INITIAL_FLAGS);
  const [filterTab, setFilterTab] = useState<FlagStatus>('open');
  const [selectedId, setSelectedId] = useState<string>('flag-1');
  const [resolutionNote, setResolutionNote] = useState<string>('');

  const openFlags = useMemo(() => flags.filter((f) => f.status === 'open'), [flags]);
  const resolvedFlags = useMemo(() => flags.filter((f) => f.status === 'resolved'), [flags]);
  const visibleFlags = filterTab === 'open' ? openFlags : resolvedFlags;

  const highSeverityCount = useMemo(
    () => openFlags.filter((f) => f.severity === 'High').length,
    [openFlags]
  );

  const selectedFlag = useMemo(
    () => visibleFlags.find((f) => f.id === selectedId) ?? visibleFlags[0] ?? null,
    [visibleFlags, selectedId]
  );

  const handleResolve = (action: ResolutionAction) => {
    if (!selectedFlag) return;
    setFlags((prev) =>
      prev.map((item) =>
        item.id === selectedFlag.id
          ? {
              ...item,
              status: 'resolved',
              resolutionAction: action,
              resolutionNote: resolutionNote.trim() || undefined,
            }
          : item
      )
    );
    setResolutionNote('');
  };

  return (
    <div className="space-y-5">
      {/* ── Header ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Flagged connections
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Placement cell · only reported or auto-flagged messages appear here. All other
            chats stay private. Sample data.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setFilterTab('open')}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
              filterTab === 'open'
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            Open ({openFlags.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('resolved')}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors',
              filterTab === 'resolved'
                ? 'bg-blue-700 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            )}
          >
            Resolved{resolvedFlags.length > 0 ? ` (${resolvedFlags.length})` : ''}
          </button>
        </div>
      </div>

      {/* ── KPI Row ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Open flags</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">{openFlags.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">High severity</p>
          <p className="mt-1.5 text-2xl font-bold text-red-700">{highSeverityCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Median time to review</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">3 h</p>
        </div>
      </div>

      {/* ── Master-Detail Split ── */}
      {visibleFlags.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-semibold text-slate-900">
            No {filterTab} flagged connections
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {filterTab === 'open'
              ? 'All reported or auto-flagged messages have been reviewed.'
              : 'Resolved cases will appear here with their audit decision.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Table */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Reason</th>
                    <th className="px-4 py-3 font-semibold">Source</th>
                    <th className="px-4 py-3 font-semibold">Severity</th>
                    <th className="px-4 py-3 font-semibold">Raised</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleFlags.map((flag) => {
                    const isSelected = selectedFlag?.id === flag.id;
                    return (
                      <tr
                        key={flag.id}
                        onClick={() => setSelectedId(flag.id)}
                        className={cn(
                          'cursor-pointer transition-colors',
                          isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                        )}
                      >
                        <td className="px-4 py-3.5 font-semibold text-slate-900">
                          {flag.reason}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">{flag.source}</td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              'font-semibold',
                              flag.severity === 'High'
                                ? 'text-red-700'
                                : flag.severity === 'Medium'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            )}
                          >
                            {flag.severity}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-slate-500">{flag.raised}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Detail Panel */}
          {selectedFlag ? (
            <div className="lg:col-span-5">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="text-base font-bold text-slate-900">
                  {selectedFlag.reason}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedFlag.source} · {selectedFlag.severity} · the 3 messages around
                  the flag are shown. Nothing else from this chat is visible.
                </p>

                {/* 3-Message Context */}
                <div className="mt-4 space-y-2 rounded-xl bg-slate-50 p-3.5">
                  {selectedFlag.transcript.map((line, idx) => (
                    <div
                      key={idx}
                      className={cn(
                        'rounded-lg px-2.5 py-1.5 text-xs leading-relaxed',
                        line.isFlagged
                          ? 'bg-red-50 text-red-950 border border-red-200/70'
                          : 'text-slate-800'
                      )}
                    >
                      <span className="font-semibold">{line.speaker}:</span> {line.text}
                    </div>
                  ))}
                </div>

                {/* Metadata Grid */}
                <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 text-xs text-slate-600 sm:grid-cols-2">
                  <div>
                    Student: <span className="text-slate-800">{selectedFlag.studentLabel}</span>
                  </div>
                  <div>
                    Alumnus: <span className="text-slate-800">{selectedFlag.alumnusLabel}</span>
                  </div>
                  <div>
                    Prior flags:{' '}
                    <span className="text-slate-800">{selectedFlag.priorFlags}</span>
                  </div>
                  <div>
                    Request purpose:{' '}
                    <span className="text-slate-800">{selectedFlag.requestPurpose}</span>
                  </div>
                </div>

                {selectedFlag.status === 'open' ? (
                  <>
                    <div className="mt-4">
                      <label
                        htmlFor="tpo-resolution-note"
                        className="block text-xs font-medium text-slate-700 mb-1.5"
                      >
                        Resolution note
                      </label>
                      <textarea
                        id="tpo-resolution-note"
                        rows={3}
                        value={resolutionNote}
                        onChange={(e) => setResolutionNote(e.target.value)}
                        placeholder="Add context for the audit log..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleResolve('Suspended alumnus chat access')}
                        className="rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 transition-colors"
                      >
                        Suspend alumnus chat access
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve('Sent warning')}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                      >
                        Send warning
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolve('Dismissed flag')}
                        className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                      >
                        Dismiss flag
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    <p className="font-semibold">
                      Decision: {selectedFlag.resolutionAction}
                    </p>
                    {selectedFlag.resolutionNote ? (
                      <p className="mt-1 text-emerald-800">
                        Note: {selectedFlag.resolutionNote}
                      </p>
                    ) : null}
                  </div>
                )}

                <p className="mt-3.5 text-[11px] text-slate-500">
                  Every decision is recorded in the audit log with the reviewer&apos;s name.
                </p>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
