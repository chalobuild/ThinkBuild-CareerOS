import { createCorrelationId } from "./security";

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "/api";

export class ApiError extends Error {
  status: number;
  requestId?: string;
  details?: Array<{ path: string; message: string }>;

  constructor(
    message: string,
    status: number,
    requestId?: string,
    details?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.requestId = requestId;
    this.details = details;
  }
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipRefresh?: boolean;
}

let refreshPromise: Promise<boolean> | null = null;

async function attemptTenantRefresh(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-Requested-With": "careeros",
          "X-Request-Id": createCorrelationId(),
        },
        body: JSON.stringify({}),
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest<T = unknown>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(method);
  const correlationId = createCorrelationId();

  const headers: Record<string, string> = {
    "X-Request-Id": correlationId,
    ...(options.headers as Record<string, string> | undefined),
  };

  if (isMutation) {
    headers["X-Requested-With"] = "careeros";
  }

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    body,
    credentials: "include",
  });

  // Attempt one silent cookie refresh for expired tenant sessions
  if (
    res.status === 401 &&
    !options.skipRefresh &&
    !path.startsWith("/auth/login") &&
    !path.startsWith("/auth/refresh") &&
    !path.startsWith("/super-admin/")
  ) {
    const refreshed = await attemptTenantRefresh();
    if (refreshed) {
      return apiRequest<T>(path, { ...options, skipRefresh: true });
    }
  }

  const requestId = res.headers.get("X-Request-Id") || correlationId;
  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? await res.json().catch(() => ({})) : await res.text();

  if (!res.ok) {
    const errObj = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};
    const message =
      typeof errObj.error === "string"
        ? errObj.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(
      message,
      res.status,
      (typeof errObj.requestId === "string" ? errObj.requestId : undefined) || requestId,
      Array.isArray(errObj.details)
        ? (errObj.details as Array<{ path: string; message: string }>)
        : undefined
    );
  }

  return data as T;
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: "GET" }),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: "POST", body }),
  put: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: "PUT", body }),
  patch: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: "PATCH", body }),
  delete: <T>(path: string, opts?: RequestOptions) =>
    apiRequest<T>(path, { ...opts, method: "DELETE" }),
  downloadText: async (path: string): Promise<string> => {
    return apiRequest<string>(path, { method: "GET" });
  },
};
