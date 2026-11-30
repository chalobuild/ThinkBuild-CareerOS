import { create } from 'zustand';
import type { DriveDetailTab, DriveState } from '../types/drive';

interface DriveActions {
  toggleBookmark: () => void;
  setActiveDetailTab: (tab: DriveDetailTab) => void;
  selectResume: (resumeId: string) => void;
  toggleIncludeGithub: () => void;
}

export const useDriveStore = create<DriveState & DriveActions>((set) => ({
  isBookmarked: false,
  activeDetailTab: 'overview',

  summary: {
    companyInitial: 'G',
    companyName: 'Google India',
    shortTitle: 'Google Intern',
    driveTag: 'CAMPUS DRIVE 2025',
    deadlineBadge: 'Closes in 3 days',
    roleTitle: 'Software Engineer Intern',
    locationLine: 'Google India · Bengaluru (Hybrid)',
    stipendLabel: 'STIPEND',
    stipendValue: '₹80,000/mo',
    durationLabel: 'DURATION',
    durationValue: '6 mos (PPO)',
    matchPercentage: 92,
    skillsVerifiedCount: 7,
    skillsTotalCount: 8,
    gapSummaryText: '1 gap: Docker (20-min prep ready)',
  },

  keyDates: [
    {
      id: 'kd-ppt',
      label: 'Pre-Placement Talk',
      value: 'Oct 14 · Main Auditorium',
    },
    {
      id: 'kd-oa',
      label: 'Online Assessment',
      value: 'Oct 18 · 10:00 AM',
    },
  ],

  tabContent: {
    summaryText:
      "Join Google's product and infrastructure squads to design, implement, and maintain distributed backend modules powering global cloud services.",
    responsibilitiesHeading: 'Key Responsibilities',
    responsibilities: [
      'Build reliable services using Python, Go, and high-performance RPC protocols.',
      'Collaborate with senior engineers, TPMs, and SREs on cloud scalability.',
      'Optimize database query plans and maintain 99.99% uptime SLAs.',
    ],
    eligibilityItems: [
      'B.E. / B.Tech (CS / IT / E&TC) graduating in 2026',
      'Minimum CGPA 8.0 / 10 with 0 active backlogs',
      'Verified DSA & Backend fundamentals on CareerOS',
    ],
    processSteps: [
      'Round 1: Online Assessment (Oct 18 · 90 min, 2 DSA problems)',
      'Round 2: Technical Interview 1 (Systems & DSA)',
      'Round 3: Technical Interview 2 (Design & Coding)',
    ],
    companyDescription:
      'Google India builds core Search, Cloud, Workspace, and Android infrastructure across Bengaluru and Hyderabad engineering hubs.',
  },

  matchDetails: {
    scoreLabel: 'Profile Match Score',
    scorePercentage: 92,
    matchTierBadge: 'High Match',
    comparisonText: 'Compared to SITRC CS Batch 2025',
    gapTitle: '1 Skill Gap Identified',
    gapPrepTime: '20 min prep',
    gapDescription:
      'Docker containers & compose basics appear in Google Cloud intern screenings.',
    gapActionLabel: 'Complete 20-min Docker Module',
    verifiedHeading: 'VERIFIED SKILLS (7/8)',
    verifiedScoreBadge: '88%',
    verifiedSkills: [
      'Python',
      'FastAPI',
      'React',
      'Data Structures',
      'Algorithms',
      'PostgreSQL',
      'Git & Linux',
    ],
  },

  applyData: {
    resumes: [
      {
        id: 'res-default',
        fileName: 'SDE_2025_v2.pdf',
        subtitle: 'Default Master Resume · Synced 2h ago',
      },
      {
        id: 'res-backend',
        fileName: 'SDE_Backend_Focused.pdf',
        subtitle: 'Tailored for Distributed Systems · 1d ago',
      },
    ],
    selectedResumeId: 'res-default',
    githubLabel: 'Include GitHub Profile',
    githubUrl: 'github.com/sitrc-dev',
    includeGithub: true,
    verifications: [
      'SITRC placement eligibility verified',
      'Oct 18 Foobar Assessment slot reserved',
    ],
  },

  /* ───── Actions ───── */
  toggleBookmark: () => set((state) => ({ isBookmarked: !state.isBookmarked })),

  setActiveDetailTab: (tab) => set({ activeDetailTab: tab }),

  selectResume: (resumeId) =>
    set((state) => ({
      applyData: {
        ...state.applyData,
        selectedResumeId: resumeId,
      },
    })),

  toggleIncludeGithub: () =>
    set((state) => ({
      applyData: {
        ...state.applyData,
        includeGithub: !state.applyData.includeGithub,
      },
    })),
}));
