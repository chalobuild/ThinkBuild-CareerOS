import { create } from "zustand";
import { api } from "@/lib/api";

export interface TenantAuthContext {
  identityId: string;
  sessionId: string;
  collegeId: string;
  tenantUserId: string;
  authMethod: string;
}

export interface SuperAdminOperator {
  id?: string;
  identityId?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  status?: string;
  roles?: string[];
  [key: string]: unknown;
}

export interface PendingTenantSelection {
  selectionToken: string;
  colleges: Array<{ id: string; name: string; slug: string; collegeCode: string }>;
}

interface AuthStore {
  tenantAuth: TenantAuthContext | null;
  superAdmin: {
    operator: SuperAdminOperator;
    mfaVerified: boolean;
    sessionId: string;
  } | null;
  initialized: boolean;
  loading: boolean;
  pendingTenantSelection: PendingTenantSelection | null;

  bootstrap: () => Promise<void>;
  setPendingTenantSelection: (val: PendingTenantSelection | null) => void;

  // Tenant Auth
  loginTenant: (email: string, password: string) => Promise<void>;
  logoutTenant: () => Promise<void>;
  switchTenant: (collegeId: string) => Promise<void>;

  // Super Admin Auth
  loginSuperAdmin: (email: string, password: string) => Promise<{ mfaRequired: boolean; mfaEnrolled?: boolean }>;
  verifySuperAdminMfa: (code: string) => Promise<void>;
  logoutSuperAdmin: () => Promise<void>;
  refreshSuperAdminMe: () => Promise<void>;
}

export const useAuthStore = create<AuthStore>((set) => ({
  tenantAuth: null,
  superAdmin: null,
  initialized: false,
  loading: false,
  pendingTenantSelection: null,

  bootstrap: async () => {
    set({ loading: true });
    const [tenantRes, saRes] = await Promise.allSettled([
      api.get<{ success: boolean; auth: TenantAuthContext }>("/auth/me", {
        skipRefresh: true,
      }),
      api.get<{
        success: boolean;
        operator: SuperAdminOperator;
        mfaVerified: boolean;
        sessionId: string;
      }>("/super-admin/auth/me", { skipRefresh: true }),
    ]);

    set({
      tenantAuth:
        tenantRes.status === "fulfilled" && tenantRes.value.auth
          ? tenantRes.value.auth
          : null,
      superAdmin:
        saRes.status === "fulfilled" && saRes.value.operator
          ? {
              operator: saRes.value.operator,
              mfaVerified: Boolean(saRes.value.mfaVerified),
              sessionId: saRes.value.sessionId || "",
            }
          : null,
      initialized: true,
      loading: false,
    });
  },

  setPendingTenantSelection: (val) => set({ pendingTenantSelection: val }),

  loginTenant: async (email, password) => {
    await api.post("/auth/login", { email, password });
    const me = await api.get<{ success: boolean; auth: TenantAuthContext }>("/auth/me");
    set({ tenantAuth: me.auth });
  },

  logoutTenant: async () => {
    await api.post("/auth/logout").catch(() => undefined);
    set({ tenantAuth: null });
  },

  switchTenant: async (collegeId) => {
    await api.post("/auth/switch-tenant", { collegeId });
    const me = await api.get<{ success: boolean; auth: TenantAuthContext }>("/auth/me");
    set({ tenantAuth: me.auth });
  },

  loginSuperAdmin: async (email, password) => {
    const res = await api.post<{
      success: boolean;
      mfaRequired?: boolean;
      mfaVerified?: boolean;
      mfaEnrolled?: boolean;
    }>("/super-admin/auth/login", { email, password });

    const me = await api.get<{
      success: boolean;
      operator: SuperAdminOperator;
      mfaVerified: boolean;
      sessionId: string;
    }>("/super-admin/auth/me");

    const mfaVerified = Boolean(me.mfaVerified ?? res.mfaVerified);
    set({
      superAdmin: {
        operator: me.operator,
        mfaVerified,
        sessionId: me.sessionId || "",
      },
    });
    return {
      mfaRequired: !mfaVerified,
      mfaEnrolled: res.mfaEnrolled,
    };
  },

  verifySuperAdminMfa: async (code) => {
    await api.post("/super-admin/auth/mfa/verify", { code });
    const me = await api.get<{
      success: boolean;
      operator: SuperAdminOperator;
      mfaVerified: boolean;
      sessionId: string;
    }>("/super-admin/auth/me");
    set({
      superAdmin: {
        operator: me.operator,
        mfaVerified: Boolean(me.mfaVerified),
        sessionId: me.sessionId || "",
      },
    });
  },

  logoutSuperAdmin: async () => {
    await api.post("/super-admin/auth/logout").catch(() => undefined);
    set({ superAdmin: null });
  },

  refreshSuperAdminMe: async () => {
    try {
      const me = await api.get<{
        success: boolean;
        operator: SuperAdminOperator;
        mfaVerified: boolean;
        sessionId: string;
      }>("/super-admin/auth/me");
      set({
        superAdmin: {
          operator: me.operator,
          mfaVerified: Boolean(me.mfaVerified),
          sessionId: me.sessionId || "",
        },
      });
    } catch {
      set({ superAdmin: null });
    }
  },
}));
