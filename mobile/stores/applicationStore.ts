import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { mobileApplicationsApi } from '../utils/api';
import type { AddOffCampusInput, Application } from '../types/application';

interface ApplicationState {
  applications: Application[];
  rewardPoints: number;
  offCampusCount: number;
  fetchApplications: () => Promise<void>;
  addOffCampusApplication: (input: AddOffCampusInput) => Promise<number>;
}

export const useApplicationStore = create<ApplicationState>((set) => ({
  rewardPoints: 0,
  offCampusCount: 0,
  applications: [],
  fetchApplications: async () => {
    if (!useAuthStore.getState().isAuthenticated) return;
    try {
      const res = await mobileApplicationsApi.getApplications();
      const d = res?.data;
      if (!d) return;
      set((state) => ({
        rewardPoints:
          typeof d.rewardPoints === 'number' ? d.rewardPoints : state.rewardPoints,
        offCampusCount:
          typeof d.offCampusCount === 'number'
            ? d.offCampusCount
            : state.offCampusCount,
      }));
    } catch {
      // Keep fallback data if backend or tenant tables are not yet seeded
    }
  },
  addOffCampusApplication: async (input) => {
    let earnedPoints = 50 + (input.hasProof ? 25 : 0);
    if (useAuthStore.getState().isAuthenticated) {
      try {
        const res = await mobileApplicationsApi.submitOffCampus({
          companyName: input.companyName.trim(),
          roleTitle: input.roleTitle.trim(),
          roleType: input.roleType,
          submissionType: input.submissionType,
          compensation: input.compensation?.trim() || undefined,
          jobUrl: input.jobUrl.trim(),
          hasProof: input.hasProof,
          proofReference: input.proofReference?.trim() || undefined,
        });
        if (typeof res?.data?.earnedPoints === 'number') {
          earnedPoints = res.data.earnedPoints;
        }
      } catch {
        // Allow local optimistic update when backend is unreachable
      }
    }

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
