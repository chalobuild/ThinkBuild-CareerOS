export type ConnectTab = 'for_you' | 'browse' | 'chats' | 'network';

export interface AlumniMentor {
  id: string;
  initials: string;
  avatarBg: string;
  name: string;
  role: string;
  department: string;
  gradYear: number;
  matchReason: string;
  topics: string[];
  availabilityLabel: string;
  replyTimeLabel: string;
}

export interface ChatMessage {
  id: string;
  sender: 'student' | 'alumni';
  text: string;
  timestamp?: string;
}

export interface SessionOffer {
  id: string;
  dateTimeLabel: string;
  status: 'pending' | 'accepted' | 'reschedule_requested';
}

export interface AlumniIncomingRequest {
  id: string;
  initials: string;
  avatarBg: string;
  studentName: string;
  department: string;
  gradYear: number;
  readinessPercent: number;
  topic: string;
  message: string;
  canReport: boolean;
  status: 'pending' | 'accepted' | 'declined' | 'reported';
}

export interface AlumniActiveChat {
  id: string;
  name: string;
  lastMessage: string;
}

export interface ConnectState {
  activeTab: ConnectTab;
  mentors: AlumniMentor[];
  selectedMentorId: string;
  helpTopics: string[];
  selectedHelpTopic: string;
  requestNote: string;
  shareNameDegree: boolean;
  shareReadinessSkills: boolean;
  shareResume: boolean;
  requestsLeftThisMonth: number;
  sentRequestIds: string[];

  // Chat state
  chatMessages: ChatMessage[];
  sessionOffer: SessionOffer;

  // Alumni-side Connect state
  openToRequests: boolean;
  monthlyLimit: number;
  monthlyUsed: number;
  alumniTopics: string[];
  incomingRequests: AlumniIncomingRequest[];
  alumniActiveChats: AlumniActiveChat[];

  // Actions
  fetchMentors: () => Promise<void>;
  setActiveTab: (tab: ConnectTab) => void;
  selectMentor: (mentorId: string) => void;
  setSelectedHelpTopic: (topic: string) => void;
  setRequestNote: (note: string) => void;
  toggleShareOption: (key: 'nameDegree' | 'readinessSkills' | 'resume') => void;
  submitConnectionRequest: () => Promise<void>;
  sendChatMessage: (text: string) => Promise<void>;
  respondToSessionOffer: (status: 'accepted' | 'reschedule_requested') => Promise<void>;
  setOpenToRequests: (open: boolean) => Promise<void>;
  handleIncomingRequest: (
    requestId: string,
    action: 'accepted' | 'declined' | 'reported'
  ) => Promise<void>;
}
