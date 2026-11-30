import { create } from 'zustand';
import type { AcademicsState } from '../types/academics';

export const useAcademicsStore = create<AcademicsState>(() => ({
  summary: {
    cgpa: 8.94,
    cgpaScale: 10,
    liveBacklogs: 0,
    completedSemesters: 7,
    totalSemesters: 8,
    verifiedBy: 'Verified by SITRC Registrar',
  },

  semesters: [
    { label: 'S1', sgpa: 8.6, status: 'completed' },
    { label: 'S2', sgpa: 8.8, status: 'completed' },
    { label: 'S3', sgpa: 8.9, status: 'completed' },
    { label: 'S4', sgpa: 9.0, status: 'completed' },
    { label: 'S5', sgpa: 9.0, status: 'completed' },
    { label: 'S6', sgpa: 9.1, status: 'completed' },
    { label: 'S7', sgpa: 9.2, status: 'completed' },
    { label: 'S8', sgpa: null, status: 'in-progress' },
  ],

  trend: 'rising',

  inProgressNote:
    'Semester 8 is in progress. Results appear after the registrar uploads them.',

  records: [
    {
      id: 'degree',
      icon: 'school-outline',
      title: 'B.E. Computer Engineering',
      subtitle: 'SITRC · Savitribal Phule Pune Univ.',
      score: '8.94',
    },
    {
      id: 'class12',
      icon: 'file-document-outline',
      title: 'Class 12',
      subtitle: 'Board percentage',
      score: '91%',
    },
    {
      id: 'class10',
      icon: 'file-document-outline',
      title: 'Class 10',
      subtitle: 'Board percentage',
      score: '94%',
    },
  ],

  documents: [
    {
      id: 'marksheets',
      icon: 'file-certificate-outline',
      title: 'Semester marksheets',
      fileCount: 7,
      verified: true,
    },
  ],
}));
