import { create } from 'zustand';
import { api } from '@/lib/api';

export type Role = 'STUDENT' | 'TPO' | 'RECRUITER' | 'ALUMNI' | 'SUPER_ADMIN';
export interface SessionUser {
  id: string; name: string; email: string; role: Role; status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  collegeId: string | null; college?: { id: string; name: string; code: string } | null; company?: { id: string; name: string } | null;
}

interface AuthState {
  user: SessionUser | null;
  loading: boolean;
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<SessionUser>;
  register: (kind: 'student' | 'recruiter' | 'alumni', body: Record<string, unknown>) => Promise<SessionUser>;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,
  bootstrap: async () => {
    try {
      const { user } = await api.get<{ user: SessionUser }>('/auth/me');
      set({ user, loading: false });
    } catch {
      set({ user: null, loading: false });
    }
  },
  login: async (email, password) => {
    await api.post('/auth/login', { email, password });
    const { user } = await api.get<{ user: SessionUser }>('/auth/me');
    set({ user });
    return user;
  },
  register: async (kind, body) => {
    await api.post(`/auth/register/${kind}`, body);
    const { user } = await api.get<{ user: SessionUser }>('/auth/me');
    set({ user });
    return user;
  },
  logout: async () => {
    await api.post('/auth/logout').catch(() => undefined);
    set({ user: null });
  },
}));

export const homePath = (role: Role) => ({ STUDENT: '/student', TPO: '/tpo', RECRUITER: '/recruiter', ALUMNI: '/alumni', SUPER_ADMIN: '/admin' })[role];
