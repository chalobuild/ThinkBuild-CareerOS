import { create } from 'zustand';
import type { RoadmapState } from '../types/roadmap';

interface RoadmapActions {
  toggleCompletedCollapsed: () => void;
  toggleTopic: (topicId: string) => void;
  setDraftRole: (roleId: string) => void;
  setDraftBenchmark: (benchmarkId: string) => void;
  initDraftGoal: () => void;
  applyGoalChanges: () => void;
}

export const useRoadmapStore = create<RoadmapState & RoadmapActions>((set) => ({
  roles: [
    { id: 'backend', label: 'Backend Software' },
    { id: 'fullstack', label: 'Full Stack' },
    { id: 'cloud-devops', label: 'Cloud & DevOps' },
    { id: 'data-eng', label: 'Data Engineering' },
  ],
  selectedRoleId: 'backend',
  draftRoleId: 'backend',

  benchmarks: [
    {
      id: 'tier-1',
      title: 'Tier-1 (FAANG / MNC)',
      shortLabel: 'Tier-1',
      drivesBadge: '42 Drives',
      description: 'Calibrated on SITRC 2024 Alumni & 42 Google/Amazon drives',
    },
    {
      id: 'tier-2',
      title: 'Tier-2 (Product Startups)',
      shortLabel: 'Tier-2',
      drivesBadge: '28 Drives',
      description: 'Focused on rapid shipping, APIs & system reliability',
    },
    {
      id: 'core',
      title: 'Core / Service MNCs',
      shortLabel: 'Core',
      drivesBadge: '65 Drives',
      description: 'Focused on DSA fundamentals, Java/Python & SQL',
    },
  ],
  selectedBenchmarkId: 'tier-1',
  draftBenchmarkId: 'tier-1',

  readiness: {
    label: 'Overall Readiness',
    percentage: 62,
    statusBadge: 'On track',
    subtitle: '2 of 5 stages done · ~4 weeks to go',
  },

  recommendedNext: {
    badgeText: 'Recommended Next · 42 SITRC Drives',
    title: 'Close your Redis caching gap (45m)',
    description:
      'High-throughput caching is the top gap for Google and Amazon backend drives.',
    ctaLabel: 'Open Stage 3 & Start Check →',
  },

  completedCollapsed: false,
  completedSummaryLabel: '2 earlier stages completed',
  completedMilestones: [
    {
      id: 'ms-1',
      title: '1. Programming Fundamentals & CS Core',
      percentage: 100,
    },
    {
      id: 'ms-2',
      title: '2. RESTful Systems & Backend APIs',
      percentage: 100,
    },
  ],

  activeStage: {
    stageBadge: 'STAGE 3 · ACTIVE',
    stageOfTotalLabel: 'Stage 3 of 5',
    title: 'Modern Databases & Caching',
    whyMattersText:
      'Redis caching & pub/sub patterns appeared in 42 recent Google & Amazon SITRC placement drives.',
    checklistHeading: 'TOPIC CHECKLIST (TAP TO TOGGLE)',
    topics: [
      {
        id: 't-pg-index',
        title: 'PostgreSQL Indexing (B-Tree, GIN) & Query Plans',
        verified: true,
      },
      {
        id: 't-acid',
        title: 'ACID Transaction Isolation Levels & Row-Locking',
        verified: true,
      },
      {
        id: 't-redis-cache',
        title: 'Redis Caching Patterns (Cache-Aside, Write-Through)',
        verified: false,
        pendingLabel: 'Pending · ~20m',
      },
      {
        id: 't-redis-pubsub',
        title: 'Redis Pub/Sub Channels & Stream Processing',
        verified: false,
        pendingLabel: 'Pending · ~20m',
      },
    ],
    checkButtonLabel: 'Take 15-min Redis Skill Check',
  },

  /* ───── Actions ───── */
  toggleCompletedCollapsed: () =>
    set((state) => ({ completedCollapsed: !state.completedCollapsed })),

  toggleTopic: (topicId) =>
    set((state) => ({
      activeStage: {
        ...state.activeStage,
        topics: state.activeStage.topics.map((t) =>
          t.id === topicId ? { ...t, verified: !t.verified } : t,
        ),
      },
    })),

  setDraftRole: (roleId) => set({ draftRoleId: roleId }),

  setDraftBenchmark: (benchmarkId) => set({ draftBenchmarkId: benchmarkId }),

  initDraftGoal: () =>
    set((state) => ({
      draftRoleId: state.selectedRoleId,
      draftBenchmarkId: state.selectedBenchmarkId,
    })),

  applyGoalChanges: () =>
    set((state) => ({
      selectedRoleId: state.draftRoleId,
      selectedBenchmarkId: state.draftBenchmarkId,
    })),
}));
