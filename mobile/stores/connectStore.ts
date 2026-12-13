import { create } from 'zustand';
import type { ConnectState } from '../types/connect';

export const useConnectStore = create<ConnectState>((set) => ({
  activeTab: 'for_you',
  selectedMentorId: 'priya-nair',

  mentors: [
    {
      id: 'priya-nair',
      initials: 'PN',
      avatarBg: '#6d28d9',
      name: 'Priya Nair',
      role: 'SDE II at Microsoft',
      department: 'Computer Engineering',
      gradYear: 2022,
      matchReason: 'Same department, and she interviewed for the role you are targeting.',
      topics: ['Interview prep', 'System design', 'Referrals'],
      availabilityLabel: 'Open this week',
      replyTimeLabel: 'Replies within 3 days, usually',
    },
    {
      id: 'rohan-mehta',
      initials: 'RM',
      avatarBg: '#9a3412',
      name: 'Rohan Mehta',
      role: 'Product analyst at Atlassian',
      department: 'Computer Engineering',
      gradYear: 2021,
      matchReason: 'Speaking at the campus talk on Sep 30.',
      topics: ['Career guidance', 'Resume review'],
      availabilityLabel: 'Open this month',
      replyTimeLabel: 'Replies within 5 days, usually',
    },
    {
      id: 'sneha-kulkarni',
      initials: 'SK',
      avatarBg: '#0f766e',
      name: 'Sneha Kulkarni',
      role: 'Data engineer at Amazon',
      department: 'Computer Engineering',
      gradYear: 2020,
      matchReason: 'Strong match with your Docker and cloud skills.',
      topics: ['Cloud', 'Mock interview'],
      availabilityLabel: 'Open this week',
      replyTimeLabel: 'Replies within 2 days, usually',
    },
  ],

  helpTopics: [
    'Interview prep',
    'Referral advice',
    'Mock interview',
    'Career guidance',
    'Resume review',
  ],
  selectedHelpTopic: 'Interview prep',
  requestNote:
    'Hi Priya, I am a final-year Computer Engineering student preparing for the Microsoft SDE interview. Could you share what the system design round was like for you?',
  shareNameDegree: true,
  shareReadinessSkills: true,
  shareResume: false,
  requestsLeftThisMonth: 3,
  sentRequestIds: [],

  chatMessages: [
    {
      id: 'm1',
      sender: 'student',
      text: 'Hi Priya, thank you for accepting. Could you share what the system design round was like?',
    },
    {
      id: 'm2',
      sender: 'alumni',
      text: 'Sure! They gave me a notification service. Focus on queues, retries and how you handle scale.',
    },
    {
      id: 'm3',
      sender: 'alumni',
      text: 'I can do a 20-minute walkthrough on Friday if you like.',
    },
  ],

  sessionOffer: {
    id: 's1',
    dateTimeLabel: 'Friday, 5:00 PM · 20 minutes · video call',
    status: 'pending',
  },

  openToRequests: true,
  monthlyLimit: 4,
  monthlyUsed: 2,
  alumniTopics: ['Interview prep', 'Referral advice', 'System design'],

  incomingRequests: [
    {
      id: 'req-atharva',
      initials: 'AK',
      avatarBg: '#6d28d9',
      studentName: 'Atharva K.',
      department: 'Computer Engineering',
      gradYear: 2025,
      readinessPercent: 78,
      topic: 'Interview prep',
      message:
        'Hi, I am preparing for the Microsoft SDE interview. Could you share what the system design round was like?',
      canReport: true,
      status: 'pending',
    },
    {
      id: 'req-meera',
      initials: 'MR',
      avatarBg: '#0f766e',
      studentName: 'Meera R.',
      department: 'Computer Engineering',
      gradYear: 2026,
      readinessPercent: 64,
      topic: 'Referral advice',
      message:
        'Could I ask how referrals work at your company? My resume is attached for review.',
      canReport: false,
      status: 'pending',
    },
  ],

  alumniActiveChats: [
    {
      id: 'chat-karan',
      name: 'Karan P.',
      lastMessage: 'Thanks, that helps a lot!',
    },
  ],

  setActiveTab: (activeTab) => set({ activeTab }),
  selectMentor: (selectedMentorId) => set({ selectedMentorId }),
  setSelectedHelpTopic: (selectedHelpTopic) => set({ selectedHelpTopic }),
  setRequestNote: (requestNote) => set({ requestNote }),
  toggleShareOption: (key) =>
    set((state) => {
      if (key === 'nameDegree') return { shareNameDegree: !state.shareNameDegree };
      if (key === 'readinessSkills')
        return { shareReadinessSkills: !state.shareReadinessSkills };
      return { shareResume: !state.shareResume };
    }),
  submitConnectionRequest: () =>
    set((state) => ({
      requestsLeftThisMonth: Math.max(0, state.requestsLeftThisMonth - 1),
      sentRequestIds: state.sentRequestIds.includes(state.selectedMentorId)
        ? state.sentRequestIds
        : [...state.sentRequestIds, state.selectedMentorId],
    })),
  sendChatMessage: (text) =>
    set((state) => {
      const trimmed = text.trim();
      if (!trimmed) return state;
      return {
        chatMessages: [
          ...state.chatMessages,
          { id: `m-${Date.now()}`, sender: 'student', text: trimmed },
        ],
      };
    }),
  respondToSessionOffer: (status) =>
    set((state) => ({
      sessionOffer: { ...state.sessionOffer, status },
    })),
  setOpenToRequests: (openToRequests) => set({ openToRequests }),
  handleIncomingRequest: (requestId, action) =>
    set((state) => ({
      monthlyUsed:
        action === 'accepted'
          ? Math.min(state.monthlyLimit, state.monthlyUsed + 1)
          : state.monthlyUsed,
      incomingRequests: state.incomingRequests.map((req) =>
        req.id === requestId ? { ...req, status: action } : req
      ),
    })),
}));
