import { Stack } from 'expo-router';
import '../global.css';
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
