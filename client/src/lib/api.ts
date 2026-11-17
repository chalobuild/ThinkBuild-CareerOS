const BASE = `${import.meta.env.VITE_API_URL ?? ''}/api`;

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string, public fields?: Record<string, string[]>) {
    super(message);
  }
}

let refreshing: Promise<boolean> | null = null;
async function tryRefresh() {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include', headers: { 'X-Requested-With': 'careeros' } })
    .then((r) => r.ok)
    .catch(() => false)
    .finally(() => { setTimeout(() => (refreshing = null), 0); });
  return refreshing;
}

type Opts = { method?: string; body?: unknown; form?: FormData; query?: Record<string, unknown> };

async function request<T>(path: string, opts: Opts = {}, retry = true): Promise<T> {
  const qs = opts.query
    ? '?' + new URLSearchParams(Object.entries(opts.query).filter(([, v]) => v !== undefined && v !== '' && v !== null).map(([k, v]) => [k, String(v)])).toString()
    : '';
  const headers: Record<string, string> = { 'X-Requested-With': 'careeros' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}${qs === '?' ? '' : qs}`, {
      method: opts.method ?? 'GET', credentials: 'include', headers,
      body: opts.form ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.', 'NETWORK');
  }
  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    if (await tryRefresh()) return request<T>(path, opts, false);
  }
  if (res.status === 204) return undefined as T;
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const data = isJson ? await res.json() : await res.text();
  if (!res.ok) {
    const e = (data as { error?: { message?: string; code?: string; fields?: Record<string, string[]> } })?.error;
    throw new ApiError(res.status, e?.message ?? 'Something went wrong', e?.code, e?.fields);
  }
  return data as T;
}

export const api = {
  get: <T>(p: string, query?: Record<string, unknown>) => request<T>(p, { query }),
  post: <T>(p: string, body?: unknown) => request<T>(p, { method: 'POST', body: body ?? {} }),
  put: <T>(p: string, body?: unknown) => request<T>(p, { method: 'PUT', body }),
  patch: <T>(p: string, body?: unknown) => request<T>(p, { method: 'PATCH', body: body ?? {} }),
  del: <T>(p: string) => request<T>(p, { method: 'DELETE' }),
  upload: <T>(p: string, form: FormData) => request<T>(p, { method: 'POST', form }),
  url: (p: string) => `${BASE}${p}`,
};

export interface Paged<T> { data: T[]; meta: { page: number; pageSize: number; total: number; totalPages: number } }
