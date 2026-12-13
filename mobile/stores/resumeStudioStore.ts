import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { mobileResumeStudioApi } from '../utils/api';
import type {
  ChatMessage,
  ChatSuggestedEdit,
  ResumeStudioState,
  ResumeStudioTab,
  TemplateFilter,
} from '../types/resumeStudio';

export interface ResumeSessionSummary {
  id: string;
  fileName: string;
  resumeText?: string;
  atsScore?: number;
  messageCount: number;
  appliedUpdates?: { section: string; removedText?: string; addedText: string }[];
  history?: {
    role: 'user' | 'assistant' | 'system';
    text: string;
    suggestedEdits?: Omit<ChatSuggestedEdit, 'status' | 'isIterating'>[];
  }[];
  updatedAt: number;
}

interface ResumeStudioActions {
  conversationId: string | null;
  sessions: ResumeSessionSummary[];
  isSending: boolean;
  isUploading: boolean;
  isSavingDoc: boolean;
  fetchSessions: () => Promise<void>;
  selectSession: (sessionId: string) => void;
  startNewChat: (sourceConversationId?: string) => Promise<void>;
  updateDocumentText: (text: string) => void;
  saveDocumentText: () => Promise<void>;
  selectTarget: (targetId: string) => void;
  setActiveTab: (tab: ResumeStudioTab) => void;
  setInputText: (text: string) => void;
  sendMessage: (text: string) => Promise<void>;
  uploadAndIngestResume: (formData: FormData) => Promise<void>;
  dismissSuggestion: (messageId: string, suggestionId: string) => void;
  toggleReviewSuggestedEdit: (messageId: string, editId: string) => void;
  acceptSuggestedEdit: (
    messageId: string,
    editId: string,
    filledProposedText?: string,
  ) => Promise<void>;
  rejectSuggestedEdit: (messageId: string, editId: string) => void;
  iterateSuggestedEdit: (messageId: string, editId: string, feedback: string) => Promise<void>;
  acceptEditorChange: (changeId: string) => void;
  rejectEditorChange: (changeId: string) => void;
  acceptCurrentChange: () => void;
  rejectCurrentChange: () => void;
  setTemplateFilter: (filter: TemplateFilter) => void;
  setTemplateSearchQuery: (query: string) => void;
  selectTemplate: (templateId: string) => void;
  dismissFix: (fixId: string) => void;
  duplicateDriveVersion: (versionId: string) => void;
  createNewDriveVersion: () => void;
}

let nextId = 100;

function formatSuggestionLine(it: unknown): string | null {
  if (typeof it === 'string') return `• ${it}`;
  if (!it || typeof it !== 'object') return null;
  const obj = it as Record<string, unknown>;
  const cat = obj.category ?? obj.Category ?? obj.section;
  const text =
    obj.action ?? obj.Action ?? obj.proposed_text ?? obj.issue ?? obj.Issue;
  if (!text && !cat) return null;
  return cat ? `• [${String(cat)}] ${String(text ?? '')}`.trim() : `• ${String(text)}`;
}

function applyTextPatch(
  baseText: string,
  section: string,
  removedText: string | undefined,
  addedText: string,
): string {
  if (removedText && baseText.includes(removedText)) {
    return baseText.replace(removedText, addedText);
  }
  return `${baseText}\n[${section}] ${addedText}`.trim();
}

function buildSyncedStudioPatch(
  state: ResumeStudioState,
  opts: {
    fileName?: string;
    resumeText?: string;
    atsScore?: number;
    appliedUpdates?: { section: string; removedText?: string; addedText: string }[];
    suggestionsObj?: Record<string, unknown>;
    suggestedEdits?: ChatSuggestedEdit[];
  },
): Partial<ResumeStudioState> {
  const fileName = opts.fileName || state.documentContent.fileName || 'Uploaded Resume';
  const resumeText = opts.resumeText?.trim();
  const firstLine =
    resumeText
      ?.split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.length > 2 && l.length < 60) ??
    fileName.replace(/\.[^.]+$/, '');

  const updatedDoc = resumeText
    ? {
        ...state.documentContent,
        fileName,
        fullResumeText: resumeText,
        candidateName: firstLine,
        contactLine: fileName,
      }
    : {
        ...state.documentContent,
        fileName,
      };

  const appliedEdits = (opts.appliedUpdates ?? []).map((u, idx) => ({
    id: `applied-${Date.now()}-${idx}`,
    section: u.section.toUpperCase(),
    atsGain: 2,
    removedText: u.removedText ? `- ${u.removedText}` : undefined,
    addedText: `+ ${u.addedText}`,
    sourceLabel: `Applied · ${u.section.toUpperCase()}`,
    status: 'accepted' as const,
  }));

  const pendingEdits = (opts.suggestedEdits ?? []).map((e) => ({
    id: `pending-${e.id}`,
    section: e.section.toUpperCase(),
    atsGain: 2,
    removedText: e.originalText ? `- ${e.originalText}` : undefined,
    addedText: `+ ${e.proposedText}`,
    sourceLabel: `TACIE suggestion · ${e.section}`,
    status: 'pending' as const,
  }));

  const nextEditorChanges =
    appliedEdits.length > 0 || pendingEdits.length > 0
      ? [...appliedEdits, ...pendingEdits]
      : state.editorChanges;

  const target =
    state.targets.find((t) => t.id === state.selectedTargetId) ?? state.targets[0];
  const score = opts.atsScore ?? target.currentAts;

  const nextTargets =
    typeof opts.atsScore === 'number'
      ? state.targets.map((t) =>
          t.id === state.selectedTargetId
            ? {
                ...t,
                currentAts: opts.atsScore!,
                projectedAts: Math.min(99, Math.max(opts.atsScore! + 5, t.projectedAts)),
              }
            : t,
        )
      : state.targets;

  const existingDvIndex = state.driveVersions.findIndex((dv) => dv.title === fileName);
  const uploadedDriveItem = {
    id: existingDvIndex >= 0 ? state.driveVersions[existingDvIndex].id : `dv-upload-${Date.now()}`,
    initial: fileName.charAt(0).toUpperCase() || 'R',
    title: fileName,
    updatedLabel: 'Synced just now',
    atsScore: score,
    statusBadge: 'Active Resume',
    statusTone: 'purple' as const,
    actions: ['Edit', 'Duplicate', 'Share'],
  };
  const nextDriveVersions =
    existingDvIndex >= 0
      ? state.driveVersions.map((dv, i) => (i === existingDvIndex ? uploadedDriveItem : dv))
      : [uploadedDriveItem, ...state.driveVersions];

  const rawSuggestions = opts.suggestionsObj ?? {};
  const strengths = Array.isArray(rawSuggestions.strengths)
    ? (rawSuggestions.strengths as unknown[]).filter((s): s is string => typeof s === 'string')
    : [];
  const rawFixItems = Array.isArray(rawSuggestions.suggestions)
    ? (rawSuggestions.suggestions as Record<string, unknown>[])
    : [];

  const mappedFixes =
    rawFixItems.length > 0
      ? rawFixItems.slice(0, 6).map((item, idx) => ({
          id: `fix-ai-${Date.now()}-${idx}`,
          priority: idx < 2 ? ('high' as const) : ('medium' as const),
          priorityLabel: `${idx < 2 ? 'HIGH' : 'MEDIUM'} PRIORITY · ${String(
            item.section ?? item.category ?? 'RESUME',
          ).toUpperCase()}`,
          atsBadge: `+${idx < 2 ? 3 : 2} ATS`,
          atsGain: idx < 2 ? 3 : 2,
          title: String(item.issue ?? item.action ?? 'Improve resume section'),
          variant: 'achievement' as const,
          helperNote: String(item.action ?? ''),
          primaryActionLabel: 'Review in editor',
          secondaryActionLabel: 'Dismiss',
        }))
      : state.fixes;

  const nextRecruiterView = resumeText
    ? {
        ...state.recruiterView,
        candidateName: firstLine,
        academicLine: `${fileName} · Tailoring for ${target.company} ${target.role}`,
        proofItems:
          strengths.length > 0 || rawFixItems.length > 0
            ? [
                ...strengths.slice(0, 2).map((st, idx) => ({
                  id: `pr-str-${idx}`,
                  status: 'positive' as const,
                  title: st,
                })),
                ...rawFixItems.slice(0, 2).map((fx, idx) => ({
                  id: `pr-gap-${idx}`,
                  status: 'warning' as const,
                  title: String(fx.issue ?? 'Improvement opportunity'),
                  subtitle: String(fx.action ?? ''),
                })),
              ]
            : state.recruiterView.proofItems,
        atsSectionTitle: `What ${target.company}'s ATS can read`,
      }
    : state.recruiterView;

  return {
    documentContent: updatedDoc,
    editorChanges: nextEditorChanges,
    activeChangeIndex: 0,
    targets: nextTargets,
    driveVersions: nextDriveVersions,
    fixes: mappedFixes,
    recruiterView: nextRecruiterView,
  };
}

function mapSuggestedEdits(rawEdits: unknown): ChatSuggestedEdit[] {
  if (!Array.isArray(rawEdits)) return [];
  return rawEdits
    .filter(
      (e): e is Record<string, unknown> =>
        Boolean(e && typeof e === 'object' && typeof (e as Record<string, unknown>).proposedText === 'string'),
    )
    .map((e, idx) => {
      const actionRaw = String(e.action ?? 'add').toLowerCase();
      const action: 'add' | 'replace' | 'remove' =
        actionRaw === 'replace' || actionRaw === 'remove' ? actionRaw : 'add';
      return {
        id: String(e.id ?? `edit-${nextId++}-${idx}`),
        section: String(e.section ?? 'EXPERIENCE').toUpperCase(),
        title: String(e.title ?? 'Recommended resume update'),
        action,
        originalText:
          typeof e.originalText === 'string' && e.originalText.trim()
            ? e.originalText.trim()
            : undefined,
        proposedText: String(e.proposedText).trim(),
        reason:
          typeof e.reason === 'string' && e.reason.trim()
            ? e.reason.trim()
            : undefined,
        status: 'idle',
      };
    });
}

export const useResumeStudioStore = create<ResumeStudioState & ResumeStudioActions>(
  (set, get) => ({
    conversationId: null,
    sessions: [],
    isSending: false,
    isUploading: false,
    isSavingDoc: false,
    /* ───── Tailoring Targets ───── */
    selectedTargetId: 'amazon-sde-intern',
    targets: [
      {
        id: 'amazon-sde-intern',
        company: 'Amazon',
        role: 'SDE Intern',
        interviewNote: 'Interview tomorrow · 11:00 AM',
        atsLabel: 'ATS · AMAZON',
        currentAts: 88,
        projectedAts: 93,
        ifAppliedNote: 'if all applied',
      },
      {
        id: 'google-sde1',
        company: 'Google',
        role: 'SDE-1',
        interviewNote: 'Assessment due Oct 20',
        atsLabel: 'ATS · GOOGLE',
        currentAts: 84,
        projectedAts: 91,
        ifAppliedNote: 'if all applied',
      },
      {
        id: 'microsoft-sde1',
        company: 'Microsoft',
        role: 'Cloud Engineer',
        interviewNote: 'Application shortlisted',
        atsLabel: 'ATS · MICROSOFT',
        currentAts: 86,
        projectedAts: 92,
        ifAppliedNote: 'if all applied',
      },
    ],

    /* ───── Tabs ───── */
    activeTab: 'chat',

    /* ───── Chat Messages ───── */
    messages: [
      {
        id: 'msg-1',
        role: 'assistant',
        text: 'For Amazon SDE Intern, I found 3 improvements using your verified data. Nothing changes until you accept.\nSuggestion 1 of 3:',
        suggestions: [
          {
            type: 'verified-improvement',
            id: 'sug-dsa',
            title: 'Show your DSA result',
            atsBadge: '+3 ATS',
            addedText: '+ DSA & Logic Building: 94% (Top 4%), proctored by SITRC',
            verifiedReason:
              'From your verified DSA assessment · Amazon weighs this most',
            primaryLabel: 'Review in editor',
            secondaryLabel: 'Skip',
            linkedChangeId: 'chg-dsa',
          },
          {
            type: 'unverified-gap',
            id: 'sug-docker',
            title: 'Not added: Docker & Kubernetes',
            statusBadge: 'Not verified',
            description:
              "Amazon lists it, but there's no verified score yet. I only use skills you've proven.",
            actionLabel: 'Take assessment',
          },
        ],
        timestamp: Date.now() - 60_000,
      },
    ],

    /* ───── Quick Actions ───── */
    quickActions: [
      {
        id: 'qa-1',
        label: 'Next suggestion',
        prompt: 'Show me the next suggestion for Amazon SDE Intern.',
      },
      {
        id: 'qa-2',
        label: 'Interview questions',
        prompt: 'Generate likely Amazon SDE Intern interview questions from my resume.',
      },
      {
        id: 'qa-3',
        label: 'Why 88?',
        prompt: 'Explain why my current ATS score for Amazon is 88.',
      },
    ],

    inputText: '',

    /* ───── Live Editor Content & Changes ───── */
    documentContent: {
      fileName: 'Draft Resume',
      fullResumeText: [
        'Atharva Bhole',
        'Pune · atharva@sitrc.edu · github.com/atharva',
        '',
        'EDUCATION',
        'B.E. Computer Engineering, SITRC · CGPA 8.94 / 10 · 0 backlogs',
        '',
        'SKILLS',
        'Python (92%) · React.js (88%) · FastAPI (85%) · PostgreSQL (80%)',
        '',
        'PROJECTS',
        'Campus Placement API',
        '- Built REST API using FastAPI.',
      ].join('\n'),
      candidateName: 'Atharva Bhole',
      contactLine: 'Pune · atharva@sitrc.edu · github.com/atharva',
      educationLabel: 'EDUCATION',
      educationText:
        'B.E. Computer Engineering, SITRC · CGPA 8.94 / 10 · 0 backlogs',
      skillsLabel: 'SKILLS',
      skillsBaseText:
        'Python (92%) · React.js (88%) · FastAPI (85%) · PostgreSQL (80%)',
      projectsLabel: 'PROJECTS',
      projectTitle: 'Campus Placement API',
    },

    editorChanges: [
      {
        id: 'chg-dsa',
        section: 'SKILLS',
        atsGain: 3,
        addedText: '+ DSA & Logic Building (94%, Top 4%)',
        sourceLabel: 'Source: verified DSA assessment',
        status: 'pending',
      },
      {
        id: 'chg-fastapi',
        section: 'PROJECTS',
        atsGain: 2,
        removedText: '- Built REST API using FastAPI.',
        addedText:
          '+ Built a FastAPI service with PostgreSQL, verified at Intermediate (85%) through the SITRC capstone.',
        sourceLabel: 'Source: verified capstone',
        status: 'pending',
      },
    ],

    activeChangeIndex: 0,

    /* ───── Versions ───── */
    versions: [
      {
        id: 'v3',
        version: 3,
        title: 'Version 3 · Amazon Tailored Draft',
        subtitle: 'Atharva_Bhole_Resume.pdf · Verified',
        atsScore: 88,
        isCurrent: true,
      },
      {
        id: 'v2',
        version: 2,
        title: 'Version 2 · Capstone & Skills Update',
        subtitle: 'Updated Oct 10 · Verified by SITRC',
        atsScore: 84,
        isCurrent: false,
      },
      {
        id: 'v1',
        version: 1,
        title: 'Version 1 · Base Campus Resume',
        subtitle: 'Created Sep 24',
        atsScore: 76,
        isCurrent: false,
      },
    ],

    /* ───── Fixes Tab ───── */
    fixesHeaderSubtext: 'Every change opens in the editor first',
    fixes: [
      {
        id: 'fix-impact',
        priority: 'high',
        priorityLabel: 'HIGH PRIORITY · IMPACT',
        atsBadge: '+5 ATS',
        atsGain: 5,
        title: 'Show the impact of your Distributed Task Queue project',
        variant: 'proposed-bullet',
        proposedBulletLabel: 'Proposed bullet',
        proposedBulletParts: [
          { text: 'Engineered a Redis-backed worker pipeline handling ' },
          { text: '[your number]', isPlaceholder: true },
          { text: ' req/sec, reducing tail latency by ' },
          { text: '[your number]', isPlaceholder: true },
          { text: ' %.' },
        ],
        helperNote: "TACIE can't invent numbers. Add yours from the project.",
        primaryActionLabel: 'Add my numbers',
        secondaryActionLabel: 'Dismiss',
      },
      {
        id: 'fix-docker',
        priority: 'high',
        priorityLabel: 'HIGH PRIORITY · KEYWORD',
        atsBadge: '+3 ATS',
        atsGain: 3,
        title: "Docker is in Amazon's listing but not verified yet",
        variant: 'verification-note',
        helperNote:
          "TACIE only adds skills you've proven. Pass the 20-minute assessment and it will suggest adding Docker.",
        primaryActionLabel: 'Take 20-min test',
        secondaryActionLabel: 'Dismiss',
      },
      {
        id: 'fix-hackathon',
        priority: 'medium',
        priorityLabel: 'MEDIUM PRIORITY · ACHIEVEMENTS',
        atsBadge: '+2 ATS',
        atsGain: 2,
        title: 'Add your SITRC autonomous hackathon 1st place',
        variant: 'achievement',
        helperNote:
          'Verified college achievement from SITRC records. Adding it boosts recruiter scan score.',
        primaryActionLabel: 'Add to Achievements',
        secondaryActionLabel: 'Dismiss',
      },
    ],

    /* ───── Versions by Upcoming Drive ───── */
    driveVersions: [
      {
        id: 'dv-amazon',
        initial: 'A',
        title: 'Amazon · SDE Intern',
        updatedLabel: 'Updated 2 days ago',
        atsScore: 88,
        statusBadge: 'Interview tomorrow',
        statusTone: 'amber',
        actions: ['Edit', 'Duplicate', 'Share'],
      },
      {
        id: 'dv-microsoft',
        initial: 'M',
        title: 'Microsoft · Cloud Engineer',
        updatedLabel: 'Updated 3 days ago',
        atsScore: 89,
        statusBadge: 'Assessment pending',
        statusTone: 'amber',
        actions: ['Edit', 'Duplicate', 'Share'],
      },
      {
        id: 'dv-google',
        initial: 'G',
        title: 'Google · SDE',
        updatedLabel: 'Updated last week',
        atsScore: 92,
        statusBadge: 'Shortlisted',
        statusTone: 'purple',
        actions: ['Edit', 'Duplicate', 'Share'],
      },
      {
        id: 'dv-general',
        initial: 'G',
        title: 'General · Full Stack',
        updatedLabel: 'Updated last week',
        atsScore: 87,
        statusBadge: 'Default',
        statusTone: 'slate',
        actions: ['Edit', 'Duplicate', 'Share'],
      },
    ],

    /* ───── Recruiter Tab ───── */
    recruiterView: {
      sectionTitle: 'How a recruiter sees you in 10 seconds',
      candidateName: 'Atharva Bhole',
      academicLine: 'B.E. Computer Engineering · SITRC · 2026 · CGPA 8.94',
      skillTags: ['Python', 'FastAPI', 'React.js', 'PostgreSQL', 'DSA'],
      proofHeading: 'PROOF THEY NOTICE FIRST',
      proofItems: [
        {
          id: 'p1',
          status: 'positive',
          title: 'DSA 94% (Top 4%)',
          subtitle: 'Proctored by SITRC',
        },
        {
          id: 'p2',
          status: 'positive',
          title: '1st place, SITRC Autonomous Hackathon',
        },
        {
          id: 'p3',
          status: 'warning',
          title: 'Distributed Task Queue has no metrics',
          subtitle: 'Recruiters scroll past projects without numbers',
        },
      ],
      atsSectionTitle: "What Amazon's ATS can read",
      atsItems: [
        { id: 'a1', status: 'ok', title: 'Contact details' },
        { id: 'a2', status: 'ok', title: 'Education and CGPA' },
        {
          id: 'a3',
          status: 'ok',
          title: 'Skills and keywords',
          subtitle: 'Python, FastAPI, React, SQL matched',
        },
        {
          id: 'a4',
          status: 'warning',
          title: 'Impact numbers',
          subtitle: '2 projects have none',
        },
      ],
      developerViewLabel: 'Developer view',
    },

    /* ───── Templates ───── */
    templateFilters: ['All', 'ATS-safe', 'Tech', 'Minimal', 'Creative'],
    selectedTemplateFilter: 'All',
    templateSearchQuery: '',
    activeTemplateId: 'classic',
    templateBannerText:
      "Switching keeps your content. ATS-safe templates score best on Amazon's metric.",

    templates: [
      {
        id: 'classic',
        name: 'Classic',
        category: 'Minimal',
        layoutKind: 'classic',
        atsBadge: 'ATS-safe',
        isAtsSafe: true,
        tierLabel: 'Free',
      },
      {
        id: 'modern-tech',
        name: 'Modern Tech',
        category: 'Tech',
        layoutKind: 'modern-tech',
        atsBadge: 'ATS-safe',
        isAtsSafe: true,
        tierLabel: 'Free',
      },
      {
        id: 'campus-fresher',
        name: 'Campus Fresher',
        category: 'Minimal',
        layoutKind: 'campus-fresher',
        atsBadge: 'ATS-safe',
        isAtsSafe: true,
        tierLabel: 'Premium',
      },
      {
        id: 'two-column',
        name: 'Two-column',
        category: 'Tech',
        layoutKind: 'two-column',
        atsBadge: 'May lower ATS',
        isAtsSafe: false,
        tierLabel: 'Free',
      },
      {
        id: 'minimal',
        name: 'Minimal',
        category: 'Minimal',
        layoutKind: 'minimal',
        atsBadge: 'ATS-safe',
        isAtsSafe: true,
        tierLabel: 'Free',
      },
      {
        id: 'creative',
        name: 'Creative',
        category: 'Creative',
        layoutKind: 'creative',
        atsBadge: 'May lower ATS',
        isAtsSafe: false,
        tierLabel: 'Premium',
      },
    ],

    /* ───── Actions ───── */
    fetchSessions: async () => {
      if (!useAuthStore.getState().isAuthenticated) return;
      try {
        const res = await mobileResumeStudioApi.listSessions();
        if (Array.isArray(res?.data)) {
          set({ sessions: res.data });
        }
      } catch {
        // ignore if offline
      }
    },

    selectSession: (sessionId) => {
      const session = get().sessions.find((s) => s.id === sessionId);
      if (!session) return;
      const mappedMessages: ChatMessage[] = (session.history ?? [])
        .filter((h) => h.role === 'user' || h.role === 'assistant')
        .map((h, idx) => ({
          id: `hist-${session.id}-${idx}`,
          role: h.role as 'user' | 'assistant',
          text: h.text,
          ...(Array.isArray(h.suggestedEdits) && h.suggestedEdits.length > 0
            ? { suggestedEdits: mapSuggestedEdits(h.suggestedEdits) }
            : {}),
          timestamp: session.updatedAt,
        }));

      set((state) => ({
        conversationId: session.id,
        activeTab: 'chat',
        ...buildSyncedStudioPatch(state, {
          fileName: session.fileName,
          resumeText: session.resumeText,
          atsScore: session.atsScore,
          appliedUpdates: session.appliedUpdates,
        }),
        messages:
          mappedMessages.length > 0
            ? mappedMessages
            : [
                {
                  id: `msg-${nextId++}`,
                  role: 'assistant',
                  text: `Loaded "${session.fileName}". Ask me anything about this resume or target role.`,
                  timestamp: Date.now(),
                },
              ],
      }));
    },

    startNewChat: async (sourceConversationId) => {
      const sourceId =
        sourceConversationId ?? get().conversationId ?? get().sessions[0]?.id ?? undefined;
      if (useAuthStore.getState().isAuthenticated && sourceId) {
        try {
          const res = await mobileResumeStudioApi.startNewChat(sourceId);
          const d = res?.data;
          if (d?.conversationId) {
            set((state) => ({
              conversationId: d.conversationId,
              activeTab: 'chat',
              ...buildSyncedStudioPatch(state, {
                fileName: d.fileName,
                resumeText: d.resumeText,
                atsScore: d.atsScore,
                appliedUpdates: d.appliedUpdates,
              }),
              messages: [
                {
                  id: `msg-${nextId++}`,
                  role: 'assistant',
                  text: `Started a new chat with "${d.fileName || 'your resume'}". Your uploaded resume is loaded across Chat, Editor, and Recruiter tabs — what would you like to improve?`,
                  timestamp: Date.now(),
                },
              ],
            }));
            await get().fetchSessions();
            return;
          }
        } catch {
          // fallback to local reset
        }
      }

      set({
        conversationId: null,
        activeTab: 'chat',
        messages: [
          {
            id: `msg-${nextId++}`,
            role: 'assistant',
            text: 'Started a new chat. Upload a resume or ask a question to begin.',
            timestamp: Date.now(),
          },
        ],
      });
    },

    updateDocumentText: (text) =>
      set((state) => {
        const firstLine =
          text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .find((l) => l.length > 2 && l.length < 60) ??
          state.documentContent.candidateName;
        return {
          documentContent: {
            ...state.documentContent,
            fullResumeText: text,
            candidateName: firstLine,
          },
          recruiterView: {
            ...state.recruiterView,
            candidateName: firstLine,
          },
        };
      }),

    saveDocumentText: async () => {
      const { conversationId, documentContent } = get();
      const text = documentContent.fullResumeText?.trim();
      if (!conversationId || !text || !useAuthStore.getState().isAuthenticated) return;
      set({ isSavingDoc: true });
      try {
        await mobileResumeStudioApi.saveDocument({
          conversationId,
          resumeText: text,
        });
        await get().fetchSessions();
      } finally {
        set({ isSavingDoc: false });
      }
    },

    selectTarget: (targetId) => set({ selectedTargetId: targetId }),

    setActiveTab: (tab) => set({ activeTab: tab }),

    setInputText: (text) => set({ inputText: text }),

    sendMessage: async (text) => {
      if (!text.trim()) return;

      const target =
        get().targets.find((t) => t.id === get().selectedTargetId) ?? get().targets[0];

      const userMsg: ChatMessage = {
        id: `msg-${nextId++}`,
        role: 'user',
        text: text.trim(),
        timestamp: Date.now(),
      };

      set((state) => ({
        messages: [...state.messages, userMsg],
        inputText: '',
        isSending: true,
      }));

      let replyText = `Analyzing "${text.trim()}" for ${target.company} ${target.role}.`;
      let suggestedEdits: ChatSuggestedEdit[] = [];

      if (useAuthStore.getState().isAuthenticated) {
        try {
          const existingConvId = get().conversationId;

          if (existingConvId) {
            const res = await mobileResumeStudioApi.chat({
              conversationId: existingConvId,
              message: text.trim(),
              targetRole: `${target.company} ${target.role}`,
            });
            const d = res?.data;
            suggestedEdits = mapSuggestedEdits(d?.suggestedEdits);
            const editsFallback =
              suggestedEdits.length === 0 && Array.isArray(d?.suggestedEdits)
                ? d.suggestedEdits
                    .map(formatSuggestionLine)
                    .filter(Boolean)
                    .join('\n')
                : '';
            const costNote = d?.usage?.totalTokens
              ? `\n\n(${d.usage.totalTokens} tokens · $${Number(d.usage.costUsd ?? 0).toFixed(6)})`
              : '';
            replyText =
              [d?.reply, editsFallback].filter(Boolean).join('\n\n') + costNote || replyText;
          } else {
            const doc = get().documentContent;
            const acceptedBullets = get()
              .editorChanges.filter((c) => c.status !== 'rejected')
              .map((c) => c.addedText);
            const resumeText = [
              doc.candidateName,
              doc.educationText,
              doc.skillsBaseText,
              doc.projectTitle,
              ...acceptedBullets,
            ]
              .filter(Boolean)
              .join('\n');

            const res = await mobileResumeStudioApi.analyze({
              resumeText,
              jobDescription: `${target.company} ${target.role}`,
              query: text.trim(),
              includeAtsReview: false,
            });

            const d = res?.data;
            if (d?.conversationId) {
              set({ conversationId: d.conversationId });
            }
            if (d?.suggestions) {
              const s = d.suggestions;
              const summaryLine = s.summary ? `${s.summary}\n` : '';
              const items = Array.isArray(s.suggestions)
                ? s.suggestions
                    .slice(0, 3)
                    .map(formatSuggestionLine)
                    .filter(Boolean)
                    .join('\n')
                : '';
              const costNote = d.costing?.totalCostUsd
                ? `\n\n(${d.costing.totalTokens} tokens · $${d.costing.totalCostUsd})`
                : '';
              replyText = `${summaryLine}${items}${costNote}`.trim() || replyText;
            }
          }
        } catch (err) {
          replyText =
            err instanceof Error ? `AI error: ${err.message}` : 'Unable to reach AI service.';
        }
      }

      const assistantMsg: ChatMessage = {
        id: `msg-${nextId++}`,
        role: 'assistant',
        text: replyText,
        ...(suggestedEdits.length > 0 ? { suggestedEdits } : {}),
        timestamp: Date.now(),
      };

      set((state) => ({
        messages: [...state.messages, assistantMsg],
        isSending: false,
      }));
    },

    uploadAndIngestResume: async (formData) => {
      set({ isUploading: true });
      try {
        const target =
          get().targets.find((t) => t.id === get().selectedTargetId) ?? get().targets[0];
        formData.append('jobDescription', `${target.company} ${target.role}`);

        const res = await mobileResumeStudioApi.ingest(formData);
      const d = res?.data;
      if (!d) return;

      if (d.conversationId) {
        set({ conversationId: d.conversationId });
      }

      const finalScore =
        typeof d.atsReport?.final_score === 'number'
          ? d.atsReport.final_score
          : undefined;

      if (finalScore !== undefined) {
        set((state) => ({
          targets: state.targets.map((t) =>
            t.id === state.selectedTargetId ? { ...t, currentAts: finalScore } : t
          ),
        }));
      }

      const s = d.suggestions ?? {};
      const formattedItems = Array.isArray(s.suggestions)
        ? s.suggestions
            .slice(0, 3)
            .map(formatSuggestionLine)
            .filter(Boolean)
            .join('\n')
        : null;
      const lines = [
        finalScore !== undefined ? `ATS Score: ${finalScore}/100` : null,
        s.summary || null,
        formattedItems || null,
        d.quota?.remainingUnits !== undefined
          ? `Remaining AI units: ${d.quota.remainingUnits}/${d.quota.allocatedUnits}`
          : null,
      ]
        .filter(Boolean)
        .join('\n\n');

      const initialEdits = mapSuggestedEdits(d.suggestedEdits);

      set((state) => ({
        ...buildSyncedStudioPatch(state, {
          fileName: d.fileName,
          resumeText: d.resumeText,
          atsScore: finalScore,
          suggestionsObj: s,
          suggestedEdits: initialEdits,
        }),
        messages: [
          ...state.messages,
          {
            id: `msg-${nextId++}`,
            role: 'assistant',
            text: lines || 'Resume ingested and analyzed.',
            ...(initialEdits.length > 0 ? { suggestedEdits: initialEdits } : {}),
            timestamp: Date.now(),
          },
        ],
      }));
      await get().fetchSessions();
      } finally {
        set({ isUploading: false });
      }
    },

    dismissSuggestion: (messageId, suggestionId) =>
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === messageId && m.suggestions
            ? {
                ...m,
                suggestions: m.suggestions.filter((s) => s.id !== suggestionId),
              }
            : m,
        ),
      })),

    toggleReviewSuggestedEdit: (messageId, editId) =>
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === messageId && m.suggestedEdits
            ? {
                ...m,
                suggestedEdits: m.suggestedEdits.map((e) =>
                  e.id === editId && (e.status === 'idle' || e.status === 'reviewing')
                    ? { ...e, status: e.status === 'idle' ? 'reviewing' : 'idle' }
                    : e,
                ),
              }
            : m,
        ),
      })),

    acceptSuggestedEdit: async (messageId, editId, filledProposedText) => {
      const msg = get().messages.find((m) => m.id === messageId);
      const edit = msg?.suggestedEdits?.find((e) => e.id === editId);
      if (!edit || edit.status === 'accepted') return;

      const finalProposedText = filledProposedText?.trim() || edit.proposedText;

      const { conversationId } = get();
      if (conversationId && useAuthStore.getState().isAuthenticated) {
        try {
          await mobileResumeStudioApi.applyUpdate({
            conversationId,
            section: edit.section,
            removedText: edit.originalText,
            addedText: finalProposedText,
          });
        } catch {
          // keep optimistic local state even if offline
        }
      }

      set((state) => ({
        documentContent: state.documentContent.fullResumeText
          ? {
              ...state.documentContent,
              fullResumeText: applyTextPatch(
                state.documentContent.fullResumeText,
                edit.section,
                edit.originalText,
                finalProposedText,
              ),
            }
          : state.documentContent,
        messages: state.messages.map((m) =>
          m.id === messageId && m.suggestedEdits
            ? {
                ...m,
                suggestedEdits: m.suggestedEdits.map((e) =>
                  e.id === editId
                    ? { ...e, proposedText: finalProposedText, status: 'accepted' as const }
                    : e,
                ),
              }
            : m,
        ),
        editorChanges: [
          ...state.editorChanges,
          {
            id: `chg-${edit.id}`,
            section: edit.section,
            atsGain: 2,
            removedText: edit.originalText ? `- ${edit.originalText}` : undefined,
            addedText: `+ ${finalProposedText}`,
            sourceLabel: `Chat recommendation · ${edit.section}`,
            status: 'accepted' as const,
          },
        ],
        targets: state.targets.map((t) =>
          t.id === state.selectedTargetId
            ? { ...t, currentAts: Math.min(t.projectedAts, t.currentAts + 2) }
            : t,
        ),
      }));
    },

    rejectSuggestedEdit: (messageId, editId) =>
      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === messageId && m.suggestedEdits
            ? {
                ...m,
                suggestedEdits: m.suggestedEdits.map((e) =>
                  e.id === editId ? { ...e, status: 'rejected' as const } : e,
                ),
              }
            : m,
        ),
      })),

    iterateSuggestedEdit: async (messageId, editId, feedback) => {
      const trimmed = feedback.trim();
      if (!trimmed) return;

      const msg = get().messages.find((m) => m.id === messageId);
      const edit = msg?.suggestedEdits?.find((e) => e.id === editId);
      if (!edit) return;

      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === messageId && m.suggestedEdits
            ? {
                ...m,
                suggestedEdits: m.suggestedEdits.map((e) =>
                  e.id === editId ? { ...e, isIterating: true } : e,
                ),
              }
            : m,
        ),
      }));

      const iteratePrompt = `Iterate on your ${edit.section} suggestion ("${edit.title}"). Current proposed text: "${edit.proposedText}". User feedback: ${trimmed}`;
      await get().sendMessage(iteratePrompt);

      set((state) => ({
        messages: state.messages.map((m) =>
          m.id === messageId && m.suggestedEdits
            ? {
                ...m,
                suggestedEdits: m.suggestedEdits.map((e) =>
                  e.id === editId ? { ...e, isIterating: false } : e,
                ),
              }
            : m,
        ),
      }));
    },

    acceptEditorChange: (changeId) => {
      const { editorChanges, conversationId } = get();
      const change = editorChanges.find((c) => c.id === changeId);
      if (!change || change.status === 'accepted') return;

      if (conversationId && useAuthStore.getState().isAuthenticated) {
        void mobileResumeStudioApi
          .applyUpdate({
            conversationId,
            section: change.section,
            removedText: change.removedText,
            addedText: change.addedText,
          })
          .catch(() => {});
      }

      set((state) => {
        const updatedChanges = state.editorChanges.map((c) =>
          c.id === changeId ? { ...c, status: 'accepted' as const } : c,
        );

        const nextPendingIndex = updatedChanges.findIndex((c) => c.status === 'pending');
        const cleanedAdded = change.addedText.replace(/^\+\s*/, '');
        const cleanedRemoved = change.removedText?.replace(/^-\s*/, '');

        return {
          documentContent: state.documentContent.fullResumeText
            ? {
                ...state.documentContent,
                fullResumeText: applyTextPatch(
                  state.documentContent.fullResumeText,
                  change.section,
                  cleanedRemoved,
                  cleanedAdded,
                ),
              }
            : state.documentContent,
          editorChanges: updatedChanges,
          activeChangeIndex: nextPendingIndex >= 0 ? nextPendingIndex : state.activeChangeIndex,
          targets: state.targets.map((t) =>
            t.id === state.selectedTargetId
              ? { ...t, currentAts: Math.min(t.projectedAts, t.currentAts + change.atsGain) }
              : t,
          ),
        };
      });
    },

    rejectEditorChange: (changeId) =>
      set((state) => {
        const updatedChanges = state.editorChanges.map((c) =>
          c.id === changeId ? { ...c, status: 'rejected' as const } : c,
        );
        const nextPendingIndex = updatedChanges.findIndex((c) => c.status === 'pending');
        return {
          editorChanges: updatedChanges,
          activeChangeIndex: nextPendingIndex >= 0 ? nextPendingIndex : state.activeChangeIndex,
        };
      }),

    acceptCurrentChange: () => {
      const { editorChanges, activeChangeIndex, acceptEditorChange } = get();
      const targetChange =
        editorChanges[activeChangeIndex] ??
        editorChanges.find((c) => c.status === 'pending');
      if (targetChange) {
        acceptEditorChange(targetChange.id);
      }
    },

    rejectCurrentChange: () => {
      const { editorChanges, activeChangeIndex, rejectEditorChange } = get();
      const targetChange =
        editorChanges[activeChangeIndex] ??
        editorChanges.find((c) => c.status === 'pending');
      if (targetChange) {
        rejectEditorChange(targetChange.id);
      }
    },

    setTemplateFilter: (filter) => set({ selectedTemplateFilter: filter }),

    setTemplateSearchQuery: (query) => set({ templateSearchQuery: query }),

    selectTemplate: (templateId) => set({ activeTemplateId: templateId }),

    dismissFix: (fixId) =>
      set((state) => ({
        fixes: state.fixes.filter((f) => f.id !== fixId),
      })),

    duplicateDriveVersion: (versionId) =>
      set((state) => {
        const source = state.driveVersions.find((v) => v.id === versionId);
        if (!source) return state;
        const copy = {
          ...source,
          id: `dv-copy-${nextId++}`,
          title: `${source.title} (Copy)`,
          updatedLabel: 'Updated just now',
          statusBadge: 'Draft',
          statusTone: 'slate' as const,
        };
        return { driveVersions: [copy, ...state.driveVersions] };
      }),

    createNewDriveVersion: () =>
      set((state) => {
        const target =
          state.targets.find((t) => t.id === state.selectedTargetId) ?? state.targets[0];
        const created = {
          id: `dv-new-${nextId++}`,
          initial: target.company.charAt(0),
          title: `${target.company} · ${target.role} (v${state.driveVersions.length + 1})`,
          updatedLabel: 'Created just now',
          atsScore: target.currentAts,
          statusBadge: 'Draft',
          statusTone: 'slate' as const,
          actions: ['Edit', 'Duplicate', 'Share'],
        };
        return { driveVersions: [created, ...state.driveVersions] };
      }),
  }),
);
