import { create } from 'zustand';
import type { ProfileState } from '../types/profile';

export const useProfileStore = create<ProfileState>(() => ({
  user: {
    name: 'Atharva Bhole',
    initials: 'AB',
    degree: 'B.E. Computer Engineering',
    college: 'SITRC',
    graduationYear: 2026,
    tierLabel: 'Elite Tier',
    tierPercentile: 'Top 8%',
  },

  readiness: {
    percentage: 88,
    nextStepLabel: 'Next step: add your GitHub portfolio link',
    nextStepAction: 'Add',
  },

  stats: [
    { value: '8.94', label: 'CGPA / 10' },
    { value: '0', label: 'Live backlogs' },
    { value: '5', label: 'Verified skills' },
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
}));
