import { create } from 'zustand';
import type { CodingLabState, CodingLabTab } from '../types/codingLab';

interface CodingLabActions {
  setActiveTab: (tab: CodingLabTab) => void;
  setBrowseSearchQuery: (query: string) => void;
  toggleChecklistStep: (stepId: string) => void;
  toggleShowBatchRank: () => void;
  setHandoffContext: (title: string, schedulePill: string) => void;
}

export const useCodingLabStore = create<CodingLabState & CodingLabActions>((set) => ({
  activeTab: 'practice',

  /* ───── Practice Tab ───── */
  prepHero: {
    badgeLabel: 'GET READY · AMAZON SDE-1 MOCK',
    scheduleLabel: 'Tomorrow 9:30 AM',
    stepsCompleted: 1,
    stepsTotal: 3,
    weakSpotsText: 'Weak spots from your history: Graphs, DP',
    steps: [
      {
        id: 'step-practice',
        label: 'Practice 3 recommended problems (1/3)',
        completed: true,
      },
      {
        id: 'step-sys-check',
        label: 'Run the system check on your laptop',
        completed: false,
      },
      {
        id: 'step-rules',
        label: 'Review the rules',
        completed: false,
      },
    ],
    primaryCtaLabel: 'Continue prep',
    secondaryCtaLabel: 'Laptop checklist',
  },

  recommendedHeading: 'Recommended for you',
  recommendedBadge: 'Based on your mock',
  recommendedProblems: [
    {
      id: 'rec-lca',
      title: 'Lowest Common Ancestor in BST',
      difficulty: 'Medium',
      topic: 'Trees & Recursion',
      companyTag: 'Asked at Amazon +2',
      statusText: 'Not started',
      actionLabel: 'Solve',
      actionVariant: 'primary',
    },
    {
      id: 'rec-rate-limiter',
      title: 'Design a Distributed Rate Limiter',
      difficulty: 'Medium',
      topic: 'System & Concurrency',
      companyTag: 'Asked at Google +1',
      statusText: '8 of 10 tests passed',
      actionLabel: 'Continue',
      actionVariant: 'primary',
    },
    {
      id: 'rec-lru',
      title: 'LRU Cache Implementation',
      difficulty: 'Medium',
      topic: 'DLL · Hash Map',
      companyTag: 'Asked at Google',
      statusText: 'Not started',
      actionLabel: 'Solve',
      actionVariant: 'outline',
    },
  ],

  browseTotalCount: 350,
  browseSolvedCount: 142,
  browseSearchQuery: '',
  browseProblems: [
    {
      id: 'bp-twosum',
      title: 'Two Sum & Variation with K-Sum',
      metaText: 'Easy · Solved · beats 94.2%',
      solved: true,
      actionLabel: 'Review',
    },
    {
      id: 'bp-merge-intervals',
      title: 'Merge Intervals',
      metaText: 'Medium · Arrays · Not started',
      solved: false,
      actionLabel: 'Solve',
    },
  ],

  /* ───── Assessments Tab ───── */
  assessmentBanners: [
    {
      id: 'ban-proctor',
      tone: 'purple',
      text: "Only proctored assessments verify skills on your profile. Practice helps you get ready but doesn't change your scores.",
    },
    {
      id: 'ban-laptop',
      tone: 'amber',
      text: 'Tests run on a laptop or computer only. Tap a test to get a link, then open it on your laptop.',
    },
  ],

  upcomingAssessment: {
    id: 'asm-amazon-sde1',
    title: 'Amazon SDE-1 Assessment Simulator',
    badgeLabel: 'Campus drive mock',
    metaLine: 'Tomorrow 9:30 AM · 70 min · Proctored · Laptop only',
    description: '2 coding problems (Graph + DP) and 1 concurrency design.',
    actionLabel: 'Get link for laptop',
  },

  skillTestsHeading: 'Skill tests',
  skillTestsSubheading: 'From your skills gaps',
  skillTests: [
    {
      id: 'st-docker',
      title: 'Docker & Kubernetes',
      statusBadge: 'Not verified',
      metaLine: '20 min · Proctored · Laptop only',
      description:
        'Needed for Google and Microsoft SDE-1. Unlocks +3 on your Amazon ATS score.',
      actionLabel: 'Take on laptop',
      actionVariant: 'primary',
    },
    {
      id: 'st-hld',
      title: 'High-Level System Design',
      statusBadge: 'Not verified',
      metaLine: '30 min · Proctored · Laptop only',
      description: 'Recommended for Tier-1 tech roles.',
      actionLabel: 'Take on laptop',
      actionVariant: 'outline',
    },
  ],

  /* ───── Progress Tab ───── */
  totalSolved: 142,
  totalProblems: 350,
  difficultyStats: [
    { label: 'Easy', solved: 64, total: 120, color: '#10b981' },
    { label: 'Medium', solved: 68, total: 190, color: '#f59e0b' },
    { label: 'Hard', solved: 10, total: 40, color: '#ef4444' },
  ],

  topicStrengthHeading: 'Topic strength',
  topicStrengthPeriod: 'Last 30 days',
  topicStrengths: [
    {
      id: 'ts-arrays',
      name: 'Arrays & Hashing',
      percentage: 92,
      statusLabel: 'Strong',
      tone: 'emerald',
    },
    {
      id: 'ts-trees',
      name: 'Trees & Recursion',
      percentage: 74,
      statusLabel: 'Good',
      tone: 'purple',
    },
    {
      id: 'ts-sys',
      name: 'System & Concurrency',
      percentage: 61,
      statusLabel: 'Needs work',
      tone: 'amber',
    },
    {
      id: 'ts-graphs',
      name: 'Graphs',
      percentage: 58,
      statusLabel: 'Needs work',
      tone: 'amber',
    },
    {
      id: 'ts-dp',
      name: 'Dynamic Programming',
      percentage: 52,
      statusLabel: 'Needs work',
      tone: 'amber',
    },
  ],

  weakestTopic: {
    eyebrow: 'WEAKEST TOPIC',
    description:
      "Dynamic Programming is on tomorrow's mock. Try 3 easy problems to build confidence.",
    actionLabel: 'Practice DP',
  },

  streak: {
    title: '12-day streak',
    subtitle: 'Solve one problem today to keep it going',
    toggleLabel: 'Show batch rank',
    showBatchRank: false,
  },

  /* ───── Assessment Handoff Screen ───── */
  handoff: {
    screenTitle: 'Amazon SDE-1 mock',
    heroTitle: 'This test runs on a laptop or computer',
    heroDescription:
      "Proctoring needs a full-screen browser, camera and microphone, which phones can't provide.",
    schedulePill: 'Tomorrow 9:30 AM · 70 min',
    howToTitle: 'How to take it',
    steps: [
      {
        number: 1,
        title: 'Open the link on your laptop',
        description: "We'll email it to you. Sign in with your college account.",
      },
      {
        number: 2,
        title: 'Run the system check',
        description: 'Camera, microphone and full-screen test take about 2 minutes.',
      },
      {
        number: 3,
        title: 'Start at 9:30 AM',
        description: 'The test unlocks at the scheduled time.',
      },
    ],
    setupTitle: 'Set up your laptop',
    setupChecklist: [
      'Plug in your charger',
      'Use a quiet room with good lighting',
      'Close other apps and browser tabs',
      'Check your internet connection',
    ],
    primaryButtonLabel: 'Email me the link',
    secondaryButtonLabel: 'Remind me 30 minutes before',
  },

  /* ───── Actions ───── */
  setActiveTab: (tab) => set({ activeTab: tab }),

  setBrowseSearchQuery: (query) => set({ browseSearchQuery: query }),

  toggleChecklistStep: (stepId) =>
    set((state) => {
      const steps = state.prepHero.steps.map((s) =>
        s.id === stepId ? { ...s, completed: !s.completed } : s,
      );
      const completedCount = steps.filter((s) => s.completed).length;
      return {
        prepHero: {
          ...state.prepHero,
          steps,
          stepsCompleted: completedCount,
        },
      };
    }),

  toggleShowBatchRank: () =>
    set((state) => ({
      streak: {
        ...state.streak,
        showBatchRank: !state.streak.showBatchRank,
      },
    })),

  setHandoffContext: (title, schedulePill) =>
    set((state) => ({
      handoff: {
        ...state.handoff,
        screenTitle: title,
        schedulePill,
      },
    })),
}));
