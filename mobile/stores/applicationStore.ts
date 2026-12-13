import { create } from 'zustand';
import type { AddOffCampusInput, Application } from '../types/application';

interface ApplicationState {
  applications: Application[];
  rewardPoints: number;
  offCampusCount: number;
  addOffCampusApplication: (input: AddOffCampusInput) => number;
}

export const useApplicationStore = create<ApplicationState>((set) => ({
  rewardPoints: 120,
  offCampusCount: 1,
  applications: [
    {
      id: 'microsoft',
      companyName: 'Microsoft',
      role: 'Cloud Solutions\nEngineer',
      status: 'assessment-pending',
      section: 'action',
      detail: {
        prefix: 'Complete by ',
        emphasis: 'Oct 16',
        suffix: ' · 60 min',
      },
      action: {
        label: 'Login via PC to start assessment',
        title: 'Assessment',
        message: 'Starting Microsoft assessment...',
      },
    },
    {
      id: 'infosys',
      companyName: 'Infosys',
      role: 'Specialist Programme',
      status: 'offer-received',
      section: 'action',
      detail: {
        emphasis: '₹9.5 LPA',
        suffix: ' · Upload acceptance proof',
      },
      action: {
        label: 'View offer',
        title: 'Offer',
        message: 'Viewing Infosys offer letter...',
      },
    },
    {
      id: 'atlassian',
      companyName: 'Atlassian',
      role: 'Slot assignment pending',
      status: 'waiting',
      section: 'waiting',
    },
  ],
  addOffCampusApplication: (input) => {
    const earnedPoints = 50 + (input.hasProof ? 25 : 0);
    const isOffer = input.submissionType === 'Offer Received';
    const newApp: Application = {
      id: `off-campus-${Date.now()}`,
      companyName: input.companyName.trim(),
      role: `${input.roleTitle.trim()} · ${input.roleType}`,
      status: isOffer ? 'offer-received' : 'waiting',
      section: isOffer ? 'action' : 'waiting',
      isOffCampus: true,
      rewardPoints: earnedPoints,
      verificationStatus: 'Pending TPO',
      detail: {
        prefix: 'Off-campus · ',
        emphasis: `+${earnedPoints} pts`,
        suffix: input.compensation?.trim()
          ? ` · ${input.compensation.trim()} · Pending TPO`
          : ' · Pending TPO verification',
      },
    };

    set((state) => ({
      applications: [newApp, ...state.applications],
      rewardPoints: state.rewardPoints + earnedPoints,
      offCampusCount: state.offCampusCount + 1,
    }));

    return earnedPoints;
  },
}));
