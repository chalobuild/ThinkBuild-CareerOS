import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import '../global.css';
import { useAuthStore } from '../stores/authStore';
import {
  useFonts,
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
} from '@expo-google-fonts/poppins';
import {
  Lexend_400Regular,
  Lexend_500Medium,
  Lexend_600SemiBold,
  Lexend_700Bold,
} from '@expo-google-fonts/lexend';
import { ActivityIndicator, View } from 'react-native';

export default function RootLayout() {
  const router = useRouter();
  const segments = useSegments();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const hydrateSession = useAuthStore((s) => s.hydrateSession);

  useEffect(() => {
    hydrateSession();
  }, [hydrateSession]);

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
    Lexend_400Regular,
    Lexend_500Medium,
    Lexend_600SemiBold,
    Lexend_700Bold,
  });

  useEffect(() => {
    if (!fontsLoaded || !hasHydrated) return;
    const firstSegment = segments[0];
    const isPublicRoute =
      !firstSegment ||
      firstSegment === 'auth' ||
      firstSegment === 'login' ||
      firstSegment === 'sso';

    if (!isAuthenticated && !isPublicRoute) {
      router.replace('/auth');
    }
  }, [fontsLoaded, hasHydrated, isAuthenticated, segments, router]);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8f9fe' }}>
        <ActivityIndicator size="large" color="#5438d8" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{
      headerShown: false
    }}>
      <Stack.Screen name="auth" />
      <Stack.Screen name="sso" />
      <Stack.Screen name="login" />
      <Stack.Screen name="(dashboard)" />
      <Stack.Screen name="skills-matrix" />
      <Stack.Screen name="academics" />
      <Stack.Screen name="resume-studio" />
      <Stack.Screen name="resume-templates" />
      <Stack.Screen name="coding-lab" />
      <Stack.Screen name="assessment-handoff" />
      <Stack.Screen name="roadmap" />
      <Stack.Screen name="roadmap-stage" />
      <Stack.Screen name="roadmap-goal" />
      <Stack.Screen name="drive-overview" />
      <Stack.Screen name="drive-match" />
      <Stack.Screen name="drive-apply" />
      <Stack.Screen name="jobs-filters" />
      <Stack.Screen name="jobs-share" />
      <Stack.Screen name="connect-request" />
      <Stack.Screen name="connect-chat" />
      <Stack.Screen name="alumni-connect" />
      <Stack.Screen name="off-campus-add" />
      <Stack.Screen name="index" />
    </Stack>
  );
}
