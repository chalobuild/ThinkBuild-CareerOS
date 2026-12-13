import { Platform } from 'react-native';
import { create } from 'zustand';

const STORAGE_KEY = 'careeros_mobile_auth';

interface StoredSession {
  accessToken: string;
  refreshToken: string;
  collegeId: string;
  identityId: string;
  tenantUserId: string;
}

function readStoredSession(): StoredSession | null {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (
      parsed.accessToken &&
      parsed.refreshToken &&
      parsed.collegeId &&
      parsed.identityId &&
      parsed.tenantUserId
    ) {
      return parsed as StoredSession;
    }
    return null;
  } catch {
    return null;
  }
}

function saveSession(session: StoredSession | null) {
  if (Platform.OS !== 'web' || typeof window === 'undefined' || !window.localStorage) {
    return;
  }
  try {
    if (session) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export interface AuthSessionState {
  accessToken: string | null;
  refreshToken: string | null;
  collegeId: string | null;
  identityId: string | null;
  tenantUserId: string | null;
  isAuthenticated: boolean;
  hasHydrated: boolean;
  hydrateSession: () => void;
  setSession: (payload: StoredSession) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthSessionState>((set) => ({
  accessToken: null,
  refreshToken: null,
  collegeId: null,
  identityId: null,
  tenantUserId: null,
  isAuthenticated: false,
  hasHydrated: Platform.OS !== 'web',

  hydrateSession: () => {
    const stored = readStoredSession();
    if (stored) {
      set({
        accessToken: stored.accessToken,
        refreshToken: stored.refreshToken,
        collegeId: stored.collegeId,
        identityId: stored.identityId,
        tenantUserId: stored.tenantUserId,
        isAuthenticated: true,
        hasHydrated: true,
      });
    } else {
      set({ hasHydrated: true });
    }
  },

  setSession: (payload) => {
    saveSession(payload);
    set({
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      collegeId: payload.collegeId,
      identityId: payload.identityId,
      tenantUserId: payload.tenantUserId,
      isAuthenticated: true,
      hasHydrated: true,
    });
  },

  clearSession: () => {
    saveSession(null);
    set({
      accessToken: null,
      refreshToken: null,
      collegeId: null,
      identityId: null,
      tenantUserId: null,
      isAuthenticated: false,
      hasHydrated: true,
    });
  },
}));
