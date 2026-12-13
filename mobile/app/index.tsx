import { Redirect } from 'expo-router';
import { useAuthStore } from '../stores/authStore';

export default function IndexScreen() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s.hasHydrated);

  if (!hasHydrated) {
    return null;
  }

  return <Redirect href={isAuthenticated ? '/(dashboard)/home' : '/auth'} />;
}
