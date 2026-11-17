import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { toast } from '@/store/toast';
import { ApiError } from '@/lib/api';

/** GET helper with a stable key = [path, params]. */
export function useGet<T>(path: string, params?: Record<string, unknown>, opts?: { enabled?: boolean; keepPrevious?: boolean }) {
  return useQuery<T, ApiError>({
    queryKey: [path, params ?? {}],
    queryFn: () => api.get<T>(path, params),
    enabled: opts?.enabled ?? true,
    placeholderData: opts?.keepPrevious ? keepPreviousData : undefined,
  });
}

/** Mutation helper that invalidates path prefixes and shows a toast. */
export function useAct<V = void, R = unknown>(fn: (v: V) => Promise<R>, o: { success?: string; invalidate?: string[]; onSuccess?: (r: R) => void } = {}) {
  const qc = useQueryClient();
  return useMutation<R, ApiError, V>({
    mutationFn: fn,
    onSuccess: (r) => {
      if (o.success) toast.success(o.success);
      o.invalidate?.forEach((k) => qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).startsWith(k) }));
      o.onSuccess?.(r);
    },
    onError: (e) => toast.error(e.message),
  });
}
