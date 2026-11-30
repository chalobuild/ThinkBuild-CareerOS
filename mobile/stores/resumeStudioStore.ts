import { create } from 'zustand';
import type {
  ChatMessage,
  ResumeStudioState,
  ResumeStudioTab,
  TemplateFilter,
} from '../types/resumeStudio';

interface ResumeStudioActions {
  selectTarget: (targetId: string) => void;
  setActiveTab: (tab: ResumeStudioTab) => void;
  setInputText: (text: string) => void;
  sendMessage: (text: string) => void;
  dismissSuggestion: (messageId: string, suggestionId: string) => void;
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

export const useResumeStudioStore = create<ResumeStudioState & ResumeStudioActions>(
  (set, get) => ({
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
    selectTarget: (targetId) => set({ selectedTargetId: targetId }),

    setActiveTab: (tab) => set({ activeTab: tab }),

    setInputText: (text) => set({ inputText: text }),

    sendMessage: (text) => {
      if (!text.trim()) return;

      const target =
        get().targets.find((t) => t.id === get().selectedTargetId) ?? get().targets[0];

      const userMsg: ChatMessage = {
        id: `msg-${nextId++}`,
        role: 'user',
        text: text.trim(),
        timestamp: Date.now(),
      };

      const assistantMsg: ChatMessage = {
        id: `msg-${nextId++}`,
        role: 'assistant',
        text: `Analyzing "${text.trim()}" for ${target.company} ${target.role}. You can review pending verified edits in the Live editor tab anytime.`,
        timestamp: Date.now() + 300,
      };

      set((state) => ({
        messages: [...state.messages, userMsg, assistantMsg],
        inputText: '',
      }));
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

    acceptEditorChange: (changeId) =>
      set((state) => {
        const change = state.editorChanges.find((c) => c.id === changeId);
        if (!change || change.status === 'accepted') return state;

        const updatedChanges = state.editorChanges.map((c) =>
          c.id === changeId ? { ...c, status: 'accepted' as const } : c,
        );

        const nextPendingIndex = updatedChanges.findIndex((c) => c.status === 'pending');

        return {
          editorChanges: updatedChanges,
          activeChangeIndex: nextPendingIndex >= 0 ? nextPendingIndex : state.activeChangeIndex,
          targets: state.targets.map((t) =>
            t.id === state.selectedTargetId
              ? { ...t, currentAts: Math.min(t.projectedAts, t.currentAts + change.atsGain) }
              : t,
          ),
        };
      }),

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
