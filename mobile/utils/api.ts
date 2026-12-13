import { useAuthStore } from '../stores/authStore';

export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/+$/, '') || 'http://localhost:3000';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function rawFetch<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const { accessToken, refreshToken, setSession, clearSession } =
    useAuthStore.getState();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string> | undefined) ?? {}),
  };

  if (accessToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && retryOn401 && refreshToken) {
    try {
      const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (refreshRes.ok) {
        const refreshed = (await refreshRes.json()) as {
          accessToken: string;
          refreshToken: string;
          collegeId: string;
          identityId: string;
          tenantUserId: string;
        };
        setSession(refreshed);
        return rawFetch<T>(path, options, false);
      }
      clearSession();
    } catch {
      clearSession();
    }
  }

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof json?.error === 'string'
        ? json.error
        : json?.message || `Request failed (${res.status})`;
    throw new ApiError(errMsg, res.status);
  }

  return json as T;
}

async function rawMultipartFetch<T>(path: string, formData: FormData): Promise<T> {
  const { accessToken } = useAuthStore.getState();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    body: formData,
  });

  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof json?.error === 'string'
        ? json.error
        : json?.message || `Upload failed (${res.status})`;
    throw new ApiError(errMsg, res.status);
  }
  return json as T;
}

export const authApi = {
  login: (body: { email: string; password: string; collegeId?: string }) =>
    rawFetch<{
      accessToken: string;
      refreshToken: string;
      collegeId: string;
      identityId: string;
      tenantUserId: string;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  exchangeMobileSso: (handoffCode: string) =>
    rawFetch<{
      success: boolean;
      accessToken?: string;
      refreshToken?: string;
      collegeId?: string;
      identityId?: string;
      tenantUserId?: string;
      requiresTenantSelection?: boolean;
      selectionToken?: string;
      tenants?: { collegeId: string; collegeName: string }[];
    }>('/auth/sso/mobile/exchange', {
      method: 'POST',
      body: JSON.stringify({ handoffCode }),
    }),

  selectTenant: (body: { selectionToken: string; collegeId: string }) =>
    rawFetch<{
      success: boolean;
      accessToken: string;
      refreshToken: string;
      collegeId: string;
      identityId: string;
      tenantUserId: string;
    }>('/auth/sso/select-tenant', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  logout: () => rawFetch('/auth/logout', { method: 'POST' }),
};

export const mobileHomeApi = {
  getHome: () => rawFetch<{ success: boolean; data: any }>('/mobile/home'),
  getReadiness: () => rawFetch<{ success: boolean; data: any }>('/mobile/readiness'),
};

export const mobileConnectApi = {
  listMentors: (search?: string) =>
    rawFetch<{ success: boolean; data: any }>(
      `/mobile/connect/mentors${search ? `?search=${encodeURIComponent(search)}` : ''}`
    ),
  createRequest: (body: {
    alumniUserId: string;
    helpTopic: string;
    note: string;
    shareNameDegree: boolean;
    shareReadinessSkills: boolean;
    shareResume: boolean;
  }) =>
    rawFetch<{ success: boolean; data: any }>('/mobile/connect/requests', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listThreads: () =>
    rawFetch<{ success: boolean; data: any[] }>('/mobile/connect/threads'),
  getThreadMessages: (threadId: string) =>
    rawFetch<{ success: boolean; data: any }>(
      `/mobile/connect/threads/${threadId}/messages`
    ),
  sendMessage: (threadId: string, body: string) =>
    rawFetch<{ success: boolean; data: any }>(
      `/mobile/connect/threads/${threadId}/messages`,
      { method: 'POST', body: JSON.stringify({ body }) }
    ),
  respondToSession: (
    sessionId: string,
    status: 'accepted' | 'reschedule_requested'
  ) =>
    rawFetch<{ success: boolean; data: any }>(
      `/mobile/connect/sessions/${sessionId}/respond`,
      { method: 'POST', body: JSON.stringify({ status }) }
    ),
  getAlumniDashboard: () =>
    rawFetch<{ success: boolean; data: any }>('/mobile/alumni/connect'),
  updateAlumniAvailability: (body: {
    openToRequests?: boolean;
    monthlyRequestLimit?: number;
    mentorshipTopics?: string[];
  }) =>
    rawFetch<{ success: boolean; data: any }>('/mobile/alumni/availability', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  respondToIncomingRequest: (
    requestId: string,
    action: 'accepted' | 'declined' | 'reported'
  ) =>
    rawFetch<{ success: boolean; data: any }>(
      `/mobile/alumni/requests/${requestId}/respond`,
      { method: 'POST', body: JSON.stringify({ action }) }
    ),
};

export const mobileApplicationsApi = {
  getApplications: () =>
    rawFetch<{ success: boolean; data: any }>('/mobile/applications'),
  getRewards: () =>
    rawFetch<{ success: boolean; data: any }>('/mobile/rewards'),
  submitOffCampus: (body: {
    companyName: string;
    roleTitle: string;
    roleType: 'Full-Time' | 'Internship';
    submissionType: 'Applied Off-Campus' | 'Share Job Lead' | 'Offer Received';
    compensation?: string;
    jobUrl: string;
    hasProof: boolean;
    proofReference?: string;
  }) =>
    rawFetch<{ success: boolean; data: any }>(
      '/mobile/applications/off-campus',
      { method: 'POST', body: JSON.stringify(body) }
    ),
};

export const mobileProfileApi = {
  getProfile: () => rawFetch<{ success: boolean; data: any }>('/mobile/profile'),
  updateProfile: (body: {
    headline?: string | null;
    bio?: string | null;
    githubUrl?: string;
  }) =>
    rawFetch<{ success: boolean; data: any }>('/mobile/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  getSkillsMatrix: () =>
    rawFetch<{ success: boolean; data: any }>('/mobile/skills-matrix'),
  getAcademics: () =>
    rawFetch<{ success: boolean; data: any }>('/mobile/academics'),
};

export const mobileJobsApi = {
  listJobs: (params?: {
    category?: string;
    search?: string;
    onlyEligible?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    if (params?.onlyEligible) qs.set('onlyEligible', 'true');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return rawFetch<{ success: boolean; data: any }>(`/mobile/jobs${suffix}`);
  },
  toggleSave: (jobId: string) =>
    rawFetch<{ success: boolean; data: any }>(`/mobile/jobs/${jobId}/save`, {
      method: 'POST',
    }),
  apply: (jobId: string, body?: { resumeVersionId?: string; note?: string }) =>
    rawFetch<{ success: boolean; data: any }>(`/mobile/jobs/${jobId}/apply`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    }),
};

export const storageApi = {
  upload: (formData: FormData) =>
    rawMultipartFetch<{ success: boolean; data: any }>('/storage/upload', formData),
};

export const mobileResumeStudioApi = {
  listSessions: () =>
    rawFetch<{ success: boolean; data: any[] }>('/mobile/resume-studio/sessions'),
  startNewChat: (sourceConversationId?: string) =>
    rawFetch<{ success: boolean; data: any }>('/mobile/resume-studio/sessions', {
      method: 'POST',
      body: JSON.stringify(sourceConversationId ? { sourceConversationId } : {}),
    }),
  ingest: (formData: FormData) =>
    rawMultipartFetch<{ success: boolean; data: any }>(
      '/mobile/resume-studio/ingest',
      formData
    ),
  analyze: (body: {
    resumeUri?: string;
    resumeText?: string;
    jobDescription?: string;
    query?: string;
    includeAtsReview?: boolean;
  }) =>
    rawFetch<{ success: boolean; data: any }>('/mobile/resume-studio/analyze', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  chat: (body: {
    conversationId: string;
    message: string;
    targetRole?: string;
  }) =>
    rawFetch<{ success: boolean; data: any }>('/mobile/resume-studio/chat', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  applyUpdate: (body: {
    conversationId: string;
    section: string;
    removedText?: string;
    addedText: string;
  }) =>
    rawFetch<{ success: boolean; data: any }>('/mobile/resume-studio/updates', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  saveDocument: (body: { conversationId: string; resumeText: string }) =>
    rawFetch<{ success: boolean; data: any }>('/mobile/resume-studio/document', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};
