import { create } from 'zustand';
import type { SkillMatrixState } from '../types/skillMatrix';

interface SkillMatrixActions {
  selectRole: (roleId: string) => void;
}

export const useSkillMatrixStore = create<SkillMatrixState & SkillMatrixActions>((set) => ({
  selectedRoleId: 'google-sde1',

  roles: [
    {
      id: 'google-sde1',
      label: 'Google · SDE-1',
      matchPercentage: 71,
      skillsMet: 5,
      skillsTotal: 7,
      assessmentsToClose: 2,
      summaryLine: 'Take 2 assessments to close your gaps for Google SDE-1',
    },
    {
      id: 'microsoft-sde1',
      label: 'Microsoft · SDE-1',
      matchPercentage: 82,
      skillsMet: 6,
      skillsTotal: 7,
      assessmentsToClose: 1,
      summaryLine: 'Take 1 assessment to close your gaps for Microsoft SDE-1',
    },
    {
      id: 'amazon-sde1',
      label: 'Amazon · SDE-1',
      matchPercentage: 65,
      skillsMet: 4,
      skillsTotal: 7,
      assessmentsToClose: 3,
      summaryLine: 'Take 3 assessments to close your gaps for Amazon SDE-1',
    },
  ],

  legend: [
    { color: '#6d28d9', label: 'Your score' },
    { color: '#e2e8f0', label: 'Role requirement' },
    { color: '#ef4444', label: 'Below' },
  ],

  gaps: [
    {
      id: 'docker-k8s',
      title: 'Docker & Kubernetes',
      requiredScore: 70,
      actionLabel: 'Take test',
    },
    {
      id: 'hld',
      title: 'High-Level System Design',
      requiredScore: 75,
      actionLabel: 'Take test',
    },
  ],

  readySkills: [
    {
      id: 'python',
      title: 'Python',
      level: 'Advanced',
      score: 92,
      requiredScore: 85,
      source: 'Proctored test · Top 6%',
      vsReqLabel: '+7 vs req',
    },
    {
      id: 'dsa',
      title: 'DSA & Logic Building',
      level: 'Advanced',
      score: 94,
      requiredScore: 90,
      source: 'Dept. benchmark · Top 4%',
      vsReqLabel: '+4 vs req',
    },
    {
      id: 'react',
      title: 'React.js',
      level: 'Advanced',
      score: 88,
      requiredScore: 80,
      source: 'Certificate · Top 11%',
      vsReqLabel: '+8 vs req',
    },
    {
      id: 'fastapi',
      title: 'FastAPI',
      level: 'Intermediate',
      score: 85,
      requiredScore: 75,
      source: 'Capstone · Top 14%',
      vsReqLabel: '+10 vs req',
    },
    {
      id: 'postgresql',
      title: 'PostgreSQL',
      level: 'Intermediate',
      score: 80,
      requiredScore: 80,
      source: 'Proctored test · Top 22%',
      vsReqLabel: 'Meets req',
    },
  ],

  selectRole: (roleId) => set({ selectedRoleId: roleId }),
}));
