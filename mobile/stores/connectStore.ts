import { create } from 'zustand';
import { useAuthStore } from './authStore';
import { mobileConnectApi } from '../utils/api';
import { SHOW_MOCK } from '../utils/env';
import type { ConnectState } from '../types/connect';

export const useConnectStore = create<ConnectState>((set, get) => ({
  activeTab: 'for_you',
  selectedMentorId: SHOW_MOCK ? 'priya-nair' : '',

  mentors: SHOW_MOCK
    ? [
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
      ]
    : [],

  helpTopics: [
    'Interview prep',
    'Referral advice',
    'Mock interview',
    'Career guidance',
    'Resume review',
  ],
  selectedHelpTopic: 'Interview prep',
  requestNote: SHOW_MOCK
    ? 'Hi Priya, I am a final-year Computer Engineering student preparing for the Microsoft SDE interview. Could you share what the system design round was like for you?'
    : '',
  shareNameDegree: true,
  shareReadinessSkills: true,
  shareResume: false,
  requestsLeftThisMonth: SHOW_MOCK ? 3 : 5,
  sentRequestIds: [],

  chatMessages: SHOW_MOCK
    ? [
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
      ]
    : [],

  sessionOffer: SHOW_MOCK
    ? {
        id: 's1',
        dateTimeLabel: 'Friday, 5:00 PM · 20 minutes · video call',
        status: 'pending',
      }
    : {
        id: '',
        dateTimeLabel: '',
        status: 'pending',
      },

  openToRequests: true,
  monthlyLimit: 4,
  monthlyUsed: SHOW_MOCK ? 2 : 0,
  alumniTopics: ['Interview prep', 'Referral advice', 'System design'],

  incomingRequests: SHOW_MOCK
    ? [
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
      ]
    : [],

  alumniActiveChats: SHOW_MOCK
    ? [
        {
          id: 'chat-karan',
          name: 'Karan P.',
          lastMessage: 'Thanks, that helps a lot!',
        },
      ]
    : [],

  fetchMentors: async () => {
    if (!useAuthStore.getState().isAuthenticated) return;
    try {
      const res = await mobileConnectApi.listMentors();
      const d = res?.data;
      if (!d) return;
      const palette = ['#6d28d9', '#9a3412', '#0f766e'];
      if (Array.isArray(d.mentors) && d.mentors.length > 0) {
        set({
          requestsLeftThisMonth:
            typeof d.requestsLeftThisMonth === 'number'
              ? d.requestsLeftThisMonth
              : 3,
          sentRequestIds: Array.isArray(d.sentMentorIds) ? d.sentMentorIds : [],
          mentors: d.mentors.map((m: any, idx: number) => {
            const name = m.display_name || 'Alumni Mentor';
            const parts = name.trim().split(/\s+/);
            const initials =
              parts.length >= 2
                ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
                : name.slice(0, 2).toUpperCase();
            return {
              id: m.user_id ?? m.id,
              initials,
              avatarBg: palette[idx % palette.length],
              name,
              role:
                m.current_role && m.current_company
                  ? `${m.current_role} at ${m.current_company}`
                  : m.current_role || 'Alumni Mentor',
              department: m.degree || 'Computer Engineering',
              gradYear: m.graduation_year || 2022,
              matchReason: 'SITRC alumni verified for mentorship and interview prep.',
              topics: Array.isArray(m.mentorship_topics)
                ? m.mentorship_topics
                : ['Interview prep', 'Career guidance'],
              availabilityLabel: m.open_to_requests ? 'Open this week' : 'Limited',
              replyTimeLabel: `Replies within ${m.typical_reply_days ?? 3} days, usually`,
            };
          }),
        });
      }
    } catch {
      // Keep fallback data if backend or tenant tables are not yet seeded
    }
  },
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
  submitConnectionRequest: async () => {
    const state = get();
    if (useAuthStore.getState().isAuthenticated) {
      try {
        await mobileConnectApi.createRequest({
          alumniUserId: state.selectedMentorId,
          helpTopic: state.selectedHelpTopic,
          note: state.requestNote,
          shareNameDegree: state.shareNameDegree,
          shareReadinessSkills: state.shareReadinessSkills,
          shareResume: state.shareResume,
        });
      } catch {
        // Optimistic fallback when offline or using sample IDs
      }
    }
    set((s) => ({
      requestsLeftThisMonth: Math.max(0, s.requestsLeftThisMonth - 1),
      sentRequestIds: s.sentRequestIds.includes(s.selectedMentorId)
        ? s.sentRequestIds
        : [...s.sentRequestIds, s.selectedMentorId],
    }));
  },
  sendChatMessage: async (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (useAuthStore.getState().isAuthenticated) {
      try {
        const threadsRes = await mobileConnectApi.listThreads();
        const firstThreadId = threadsRes?.data?.[0]?.id;
        if (firstThreadId) {
          await mobileConnectApi.sendMessage(firstThreadId, trimmed);
        }
      } catch {
        // Optimistic fallback
      }
    }
    set((state) => ({
      chatMessages: [
        ...state.chatMessages,
        { id: `m-${Date.now()}`, sender: 'student', text: trimmed },
      ],
    }));
  },
  respondToSessionOffer: async (status) => {
    const sessionId = get().sessionOffer.id;
    if (useAuthStore.getState().isAuthenticated && sessionId !== 's1') {
      try {
        await mobileConnectApi.respondToSession(sessionId, status);
      } catch {
        // Optimistic fallback
      }
    }
    set((state) => ({
      sessionOffer: { ...state.sessionOffer, status },
    }));
  },
  setOpenToRequests: async (openToRequests) => {
    if (useAuthStore.getState().isAuthenticated) {
      try {
        await mobileConnectApi.updateAlumniAvailability({ openToRequests });
      } catch {
        // Optimistic fallback
      }
    }
    set({ openToRequests });
  },
  handleIncomingRequest: async (requestId, action) => {
    if (useAuthStore.getState().isAuthenticated) {
      try {
        await mobileConnectApi.respondToIncomingRequest(requestId, action);
      } catch {
        // Optimistic fallback
      }
    }
    set((state) => ({
      monthlyUsed:
        action === 'accepted'
          ? Math.min(state.monthlyLimit, state.monthlyUsed + 1)
          : state.monthlyUsed,
      incomingRequests: state.incomingRequests.map((req) =>
        req.id === requestId ? { ...req, status: action } : req
      ),
    }));
  },
}));
