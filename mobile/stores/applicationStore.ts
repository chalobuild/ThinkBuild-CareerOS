import { create } from 'zustand';
import type { Application } from '../types/application';

interface ApplicationState {
  applications: Application[];
}

export const useApplicationStore = create<ApplicationState>(() => ({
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
}));
