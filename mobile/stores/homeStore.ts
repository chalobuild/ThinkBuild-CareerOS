import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { mobileHomeApi } from '../utils/api';
import { SHOW_MOCK } from '../utils/env';
import type { HomeState } from '../types/home';

export const useHomeStore = create<HomeState>((set) => ({
  batchStatus: 'Live batch',
  greetingName: '',
  degree: '',
  collegeBatch: '',
  subtitle: 'Here is how your placement readiness is progressing today.',

  kpis: [
    {
      id: 'readiness',
      label: 'Readiness',
      value: '--',
      badgeText: '0% this week',
      badgeTone: 'emerald',
      badgePosition: 'below',
      subtitle: 'Placement index',
      route: '/skills-matrix',
    },
    {
      id: 'applications',
      label: 'Applications',
      value: '0',
      badgeText: 'Active',
      badgeTone: 'purple',
      badgePosition: 'inline',
      subtitle: '0 in final round',
      route: '/(dashboard)/applications',
    },
    {
      id: 'interviews',
      label: 'Interviews',
      value: '0',
      badgeText: 'Today',
      badgeTone: 'amber',
      badgePosition: 'inline',
      subtitle: 'No interviews scheduled',
      route: '/(dashboard)/applications',
    },
    {
      id: 'offers',
      label: 'Offers',
      value: '0',
      badgeText: 'Confirmed',
      badgeTone: 'emerald',
      badgePosition: 'inline',
      subtitle: 'No offers yet',
      route: '/(dashboard)/applications',
    },
  ],

  readinessIndex: {
    verifiedBy: 'Verified by T&P',
    title: 'Career Readiness Index',
    score: 0,
    tierTitle: 'Calculating tier...',
    tierSubtitle: 'Complete your profile and assessments to unlock ranking',
    breakdown: [],
    footerLinkLabel: 'View full analysis and skill gaps',
  },

  matchedJobsCount: 0,

  tacieCopilot: {
    title: 'TACIE Career Copilot',
    subtitle: 'AI recommendation',
    roleContext: 'Based on the Microsoft SDE opening, practising',
    focusTopic: 'system design (notification service)',
    liftText: '82% to 94%',
    primaryCta: 'Start a 15-minute mock interview',
    secondaryCta: 'Review resume',
  },

  nextBestActions: SHOW_MOCK
    ? [
        {
          id: 'docker-k8s',
          step: 1,
          badgeText: '+8% readiness',
          badgeTone: 'emerald',
          title: 'Complete the Docker and Kubernetes assessment',
          subtitle: 'About 15 minutes · adaptive technical quiz',
          primaryLabel: 'Start assessment',
          primaryRoute: '/(dashboard)/assessments',
          secondaryLabel: 'Remind me later',
          secondaryInteractive: true,
        },
        {
          id: 'amazon-prep',
          step: 2,
          badgeText: 'High priority',
          badgeTone: 'orange',
          title: 'Prepare for your Amazon interview',
          subtitle: 'Tomorrow, 11:00 AM · system architecture and tree traversal',
          primaryLabel: 'Open prep deck',
          primaryRoute: '/coding-lab',
          secondaryLabel: 'Meeting link',
          secondaryInteractive: true,
        },
        {
          id: 'msft-apply',
          step: 3,
          badgeText: '92% match',
          badgeTone: 'emerald',
          title: 'Apply to Microsoft Backend Engineer',
          subtitle: 'Matches 92% of your tech stack · SITRC drive closes in 2 days',
          primaryLabel: '1-click apply',
          primaryRoute: '/drive-apply',
          secondaryLabel: 'Resume already tailored',
          secondaryInteractive: false,
        },
      ]
    : [],

  upcomingEvents: SHOW_MOCK
    ? [
        {
          id: 'google-oa',
          badgeText: 'Online proctored',
          badgeTone: 'purple',
          dateLabel: 'Sep 29',
          title: 'Google technical assessment',
          subtitle: '4:00 – 6:00 PM · coding platform',
          footerLinkLabel: 'Seat registered · SITRC-402',
          route: '/assessment-handoff',
        },
        {
          id: 'msft-ppt',
          badgeText: 'Campus placement',
          badgeTone: 'emerald',
          dateLabel: 'Sep 30',
          title: 'Microsoft SDE-1 pre-placement talk',
          subtitle: '10:30 AM – 12:00 PM · SITRC Auditorium',
          footerLinkLabel: 'RSVP confirmed · Main Hall',
          route: '/drive-overview',
        },
      ]
    : [],

  fetchHome: async () => {
    if (!useAuthStore.getState().isAuthenticated) return;
    try {
      const res = await mobileHomeApi.getHome();
      const d = res?.data;
      if (!d) return;

      set((state) => ({
        batchStatus: d.batchStatus ?? state.batchStatus,
        greetingName: d.greetingName ?? state.greetingName,
        degree: d.degree ?? state.degree,
        collegeBatch: d.collegeBatch ?? state.collegeBatch,
        kpis: state.kpis.map((kpi) => {
          if (kpi.id !== 'readiness' || !d.readiness) return kpi;
          const delta = Number(d.readiness.weeklyDelta ?? 0);
          return {
            ...kpi,
            value: `${d.readiness.score}%`,
            badgeText: `${delta >= 0 ? '+' : ''}${delta}% this week`,
          };
        }),
        readinessIndex: d.readiness
          ? {
              ...state.readinessIndex,
              verifiedBy: d.readiness.verifiedBy ?? state.readinessIndex.verifiedBy,
              score: d.readiness.score ?? state.readinessIndex.score,
              tierTitle: d.readiness.tierTitle ?? state.readinessIndex.tierTitle,
              breakdown:
                Array.isArray(d.readiness.breakdown) && d.readiness.breakdown.length > 0
                  ? d.readiness.breakdown
                  : state.readinessIndex.breakdown,
            }
          : state.readinessIndex,
        nextBestActions:
          Array.isArray(d.nextBestActions) && d.nextBestActions.length > 0
            ? d.nextBestActions.map((a: any, idx: number) => ({
                id: a.id ?? `nba-${idx}`,
                step: a.step ?? idx + 1,
                badgeText: '+8% readiness',
                badgeTone: 'emerald' as const,
                title: a.title,
                subtitle: a.subtitle ?? 'Pending assessment',
                primaryLabel: 'Start assessment',
                primaryRoute: '/(dashboard)/assessments',
                secondaryLabel: 'Remind me later',
                secondaryInteractive: true,
              }))
            : state.nextBestActions,
      }));
    } catch {
      // Keep fallback data if backend or tenant tables are not yet seeded
    }
  },
}));
