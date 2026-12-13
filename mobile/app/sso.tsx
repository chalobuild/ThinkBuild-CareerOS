import { useEffect, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import {
  ActivityIndicator,
  Alert,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import Svg, { Path } from 'react-native-svg';
import { cssInterop } from 'nativewind';
import { useAuthStore } from '../stores/authStore';
import { API_BASE_URL, ApiError, authApi } from '../utils/api';

cssInterop(SafeAreaView, { className: 'style' });

function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
      />
      <Path
        fill="#FBBC05"
        d="M5.28 14.27a7.14 7.14 0 0 1 0-4.54V6.58H1.25a11.979 11.979 0 0 0 0 10.84l4.03-3.15z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
      />
    </Svg>
  );
}

export default function SSO() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleBack = () => {
    setTimeout(() => {
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/auth');
      }
    }, 120);
  };

  const handleCallbackUrl = async (url: string) => {
    const parsed = Linking.parse(url);
    const error = parsed.queryParams?.error;
    const handoffCode = parsed.queryParams?.handoffCode;

    if (typeof error === 'string') {
      setLoading(false);
      Alert.alert('SSO Failed', error);
      return;
    }

    if (typeof handoffCode !== 'string' || !handoffCode) {
      return;
    }

    try {
      const res = await authApi.exchangeMobileSso(handoffCode);
      if (res.accessToken && res.refreshToken && res.collegeId && res.identityId && res.tenantUserId) {
        useAuthStore.getState().setSession({
          accessToken: res.accessToken,
          refreshToken: res.refreshToken,
          collegeId: res.collegeId,
          identityId: res.identityId,
          tenantUserId: res.tenantUserId,
        });
        router.replace('/(dashboard)/home');
        return;
      }

      if (res.requiresTenantSelection && res.selectionToken && res.tenants?.length) {
        const selected = await authApi.selectTenant({
          selectionToken: res.selectionToken,
          collegeId: res.tenants[0].collegeId,
        });
        useAuthStore.getState().setSession(selected);
        router.replace('/(dashboard)/home');
        return;
      }

      Alert.alert('SSO Failed', 'Incomplete SSO session response.');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to complete SSO login.';
      Alert.alert('SSO Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      void handleCallbackUrl(url);
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const redirectUri = Linking.createURL('sso-callback');
      const startUrl = `${API_BASE_URL}/auth/sso/oidc/start?providerCode=google&clientType=mobile&redirectUri=${encodeURIComponent(redirectUri)}`;
      await Linking.openURL(startUrl);
    } catch {
      setLoading(false);
      Alert.alert('SSO Error', 'Could not open browser for Google SSO.');
    }
  };

  const handleLoginWithEmail = () => {
    setTimeout(() => {
      router.replace('/login');
    }, 120);
  };

  const handleTpoContact = () => {
    Alert.alert(
      'Need Help?',
      'Please contact your college Training & Placement Officer (TPO) to confirm your college email has been registered on CareerOS.',
      [{ text: 'Got it' }]
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]">
      <View className="flex-1 w-full max-w-[420px] self-center px-4 pt-4">
        {/* Header */}
        <View className="flex-row items-center justify-between mb-5">
          <TouchableOpacity
            activeOpacity={0.7}
            className="w-10 h-10 rounded-xl bg-white border border-slate-200 items-center justify-center shadow-sm"
            onPress={handleBack}
            accessibilityRole="button"
            accessibilityLabel="Go back"
          >
            <MaterialCommunityIcons
              name="chevron-left"
              size={24}
              color="#0f172a"
            />
          </TouchableOpacity>

          <View className="flex-row items-center justify-center">
            <Text className="ml-2.5 text-[#7C3AED] font-poppins-bold text-[22px] leading-7 text-slate-900">
              Career<Text className="text-black">OS</Text>
            </Text>
          </View>

          {/* Spacer to keep center alignment balanced with back button */}
          <View className="w-10 h-10" />
        </View>

        {/* Titles */}
        <Text className="font-poppins-bold text-[26px] leading-[34px] text-slate-900 mt-4 mb-2">
          Continue with College{'\n'}SSO
        </Text>
        <Text className="font-poppins text-[13.5px] leading-5 text-slate-500 mb-7">
          Sign in with the Google account issued by your college. No password or
          college code needed.
        </Text>

        {/* Card */}
        <View className="bg-white rounded-[20px] p-5 border border-slate-100 shadow-sm">
          <TouchableOpacity
            activeOpacity={0.75}
            className="h-[52px] rounded-2xl border-[1.5px] border-purple-500 bg-white flex-row items-center justify-center"
            onPress={handleGoogleSignIn}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#5438d8" />
            ) : (
              <>
                <GoogleIcon size={20} />
                <Text className="ml-2.5 font-poppins-semibold text-[15px] text-slate-900">
                  Sign in with Google
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* Info Box */}
          <View className="bg-[#f6f5ff] rounded-2xl p-3.5 mt-4 flex-row items-start">
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={18}
              color="#7c3aed"
              style={{ marginRight: 10, marginTop: 2 }}
            />
            <Text className="flex-1 font-poppins text-xs leading-[18px] text-slate-600">
              Use your college Google account. We find your college from your
              email automatically. Personal Gmail accounts are not accepted.
            </Text>
          </View>
        </View>
      </View>

      {/* Footer */}
      <View className="mt-auto pb-6 items-center px-4">
        <View className="flex-row items-center justify-center">
          <Text className="font-poppins text-[13px] leading-[18px] text-slate-500">
            Can&apos;t use SSO?{' '}
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={handleLoginWithEmail}
          >
            <Text className="font-poppins-bold text-[13px] text-brand">
              Login with Email
            </Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center justify-center mt-2">
          <Text className="font-poppins text-[11.5px] leading-4 text-slate-400">
            Trouble signing in?{' '}
          </Text>
          <TouchableOpacity
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={handleTpoContact}
          >
            <Text className="font-poppins-semibold text-[11.5px] text-brand underline">
              Contact your TPO cell
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}
