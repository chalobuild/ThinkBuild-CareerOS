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

function loadInitialSession(): StoredSession | null {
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
  setSession: (payload: StoredSession) => void;
  clearSession: () => void;
}

const initial = loadInitialSession();

export const useAuthStore = create<AuthSessionState>((set) => ({
  accessToken: initial?.accessToken ?? null,
  refreshToken: initial?.refreshToken ?? null,
  collegeId: initial?.collegeId ?? null,
  identityId: initial?.identityId ?? null,
  tenantUserId: initial?.tenantUserId ?? null,
  isAuthenticated: Boolean(initial?.accessToken),

  setSession: (payload) => {
    saveSession(payload);
    set({
      accessToken: payload.accessToken,
      refreshToken: payload.refreshToken,
      collegeId: payload.collegeId,
      identityId: payload.identityId,
      tenantUserId: payload.tenantUserId,
      isAuthenticated: true,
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
    });
  },
}));
