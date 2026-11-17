import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { ApiError } from '@/lib/api';
import { toast } from '@/store/toast';

/** Maps server-side Zod field errors onto react-hook-form fields; falls back to a toast. */
export function handleFormError<T extends FieldValues>(e: unknown, setError?: UseFormSetError<T>) {
  if (e instanceof ApiError) {
    if (e.fields && setError) {
      let mapped = false;
      for (const [k, v] of Object.entries(e.fields)) { setError(k as Path<T>, { message: v[0] }); mapped = true; }
      if (mapped) return;
    }
    toast.error(e.message);
  } else toast.error('Something went wrong. Please try again.');
}
