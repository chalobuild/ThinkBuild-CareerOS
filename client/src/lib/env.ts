export const APP_ENV: string =
  import.meta.env.APP_ENV ??
  import.meta.env.VITE_APP_ENV ??
  (import.meta.env.DEV ? 'local' : 'production');

export function isLocalEnv(): boolean {
  return APP_ENV.toLowerCase() === 'local';
}
