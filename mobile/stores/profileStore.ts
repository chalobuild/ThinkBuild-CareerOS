import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { mobileProfileApi } from '../utils/api';
import type { ProfileState } from '../types/profile';

export const useProfileStore = create<ProfileState>((set) => ({
  user: {
    name: '',
    initials: '--',
    degree: '',
    college: '',
    graduationYear: new Date().getFullYear(),
    tierLabel: 'Placement Tier',
    tierPercentile: 'Syncing...',
  },

  readiness: {
    percentage: 0,
    nextStepLabel: 'Next step: add your GitHub portfolio link',
    nextStepAction: 'Add',
  },

  stats: [
    { value: '--', label: 'CGPA / 10' },
    { value: '0', label: 'Live backlogs' },
    { value: '0', label: 'Verified skills' },
  ],

  verification: {
    label: 'Verified by SITRC Registrar',
    isVerified: true,
  },

  focusSkill: {
    title: 'Docker & Kubernetes',
    description: 'Needed for Google and Microsoft SDE-1 roles',
    actionLabel: 'Take test',
  },

  menuItems: [
    {
      id: 'skills',
      icon: 'chart-box-outline',
      title: 'Skills & Matrix',
      subtitle: '5 verified · 2 gaps to close',
    },
    {
      id: 'academics',
      icon: 'school-outline',
      title: 'Academics',
      subtitle: 'Semester results and documents',
    },
    {
      id: 'resume',
      icon: 'file-account-outline',
      title: 'Resume',
      subtitle: 'Verified · Analyze with TACIE',
    },
  ],

  fetchProfile: async () => {
    if (!useAuthStore.getState().isAuthenticated) return;
    try {
      const res = await mobileProfileApi.getProfile();
      const d = res?.data;
      if (!d?.user) return;
      set((state) => ({
        user: {
          ...state.user,
          name: d.user.name ?? state.user.name,
          initials: d.user.initials ?? state.user.initials,
          degree: d.user.degree ?? state.user.degree,
          college: d.user.college ?? state.user.college,
          graduationYear: d.user.graduationYear ?? state.user.graduationYear,
        },
        readiness: {
          ...state.readiness,
          percentage:
            typeof d.readinessPercentage === 'number'
              ? d.readinessPercentage
              : state.readiness.percentage,
        },
        stats: [
          {
            value: d.latestAcademic?.metricValue
              ? String(d.latestAcademic.metricValue)
              : state.stats[0].value,
            label: d.latestAcademic?.maxValue
              ? `${d.latestAcademic.metricName} / ${d.latestAcademic.maxValue}`
              : state.stats[0].label,
          },
          state.stats[1],
          {
            value:
              typeof d.verifiedSkillsCount === 'number'
                ? String(d.verifiedSkillsCount)
                : state.stats[2].value,
            label: state.stats[2].label,
          },
        ],
      }));
    } catch {
      // Keep fallback data if backend or tenant tables are not yet seeded
    }
  },
}));
