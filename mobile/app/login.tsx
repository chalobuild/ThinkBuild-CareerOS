import { useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { useAuthStore } from '../stores/authStore';
import { ApiError, authApi } from '../utils/api';

cssInterop(SafeAreaView, { className: 'style' });

export default function LoginScreen() {
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [collegeCode, setCollegeCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Required Fields', 'Please enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      const trimmedCollege = collegeCode.trim();
      const session = await authApi.login({
        email: email.trim(),
        password,
        ...(uuidRegex.test(trimmedCollege) ? { collegeId: trimmedCollege } : {}),
      });
      useAuthStore.getState().setSession(session);
      router.replace('/(dashboard)/home');
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Unable to reach server. Check EXPO_PUBLIC_API_URL.';
      Alert.alert('Login Failed', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = () => {
    Alert.alert(
      'Reset Password',
      'Please reach out to your college placement administrator or TPO cell to reset your account password.',
      [{ text: 'OK' }]
    );
  };

  const handleUseSSO = () => {
    setTimeout(() => {
      router.replace('/sso');
    }, 120);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="pt-4 w-full max-w-[420px] self-center px-4">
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
            <Text className="font-poppins-bold text-[26px] leading-[34px] text-slate-900 mt-4 mb-1.5">
              Login with Email
            </Text>
            <Text className="font-poppins text-[13.5px] leading-5 text-slate-500 mb-6">
              Enter the details registered with your college.
            </Text>

            {/* Card */}
            <View className="bg-white rounded-[20px] px-5 py-6 border border-slate-100 shadow-sm">
              {/* Email Field */}
              <View className="mb-4">
                <Text className="font-poppins-semibold text-[13px] leading-[18px] text-slate-900 mb-1.5">
                  Email
                </Text>
                <TextInput
                  className="h-12 rounded-xl border-[1.5px] border-purple-300 bg-white px-3.5 font-poppins text-sm text-slate-900 outline-none focus:outline-none focus:border-purple-300"
                  style={{ outlineStyle: 'none' } as any}
                  underlineColorAndroid="transparent"
                  placeholder="you@college.edu"
                  placeholderTextColor="#94a3b8"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              {/* Password Field */}
              <View className="mb-4">
                <Text className="font-poppins-semibold text-[13px] leading-[18px] text-slate-900 mb-1.5">
                  Password
                </Text>
                <View className="h-12 rounded-xl border-[1.5px] border-purple-300 bg-white pl-3.5 pr-2 flex-row items-center">
                  <TextInput
                    className="flex-1 h-full font-poppins text-sm text-slate-900 outline-none focus:outline-none"
                    style={{ outlineStyle: 'none' } as any}
                    underlineColorAndroid="transparent"
                    placeholder="Enter your password"
                    placeholderTextColor="#94a3b8"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity
                    activeOpacity={0.6}
                    className="p-1.5 items-center justify-center"
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <MaterialCommunityIcons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={20}
                      color="#64748b"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* College Code Field */}
              <View className="mb-4">
                <Text className="font-poppins-semibold text-[13px] leading-[18px] text-slate-900 mb-1.5">
                  College code
                </Text>
                <TextInput
                  className="h-12 rounded-xl border-[1.5px] border-purple-300 bg-white px-3.5 font-poppins text-sm text-slate-900 outline-none focus:outline-none focus:border-purple-300"
                  style={{ outlineStyle: 'none' } as any}
                  underlineColorAndroid="transparent"
                  placeholder="e.g. SRMC-1024"
                  placeholderTextColor="#94a3b8"
                  value={collegeCode}
                  onChangeText={setCollegeCode}
                  autoCapitalize="characters"
                  autoCorrect={false}
                />
                <Text className="mt-1.5 font-poppins text-[11.5px] leading-4 text-slate-500">
                  Don&apos;t know your code? Ask your TPO cell.
                </Text>
              </View>

              {/* Forgot Password Link */}
              <TouchableOpacity
                activeOpacity={0.7}
                className="self-end -mt-1 mb-5"
                onPress={handleForgotPassword}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text className="font-poppins-semibold text-[13px] text-brand">
                  Forgot password?
                </Text>
              </TouchableOpacity>

              {/* Login Button */}
              <TouchableOpacity
                activeOpacity={0.8}
                className="h-[50px] rounded-2xl bg-brand items-center justify-center shadow-md shadow-brand/30"
                onPress={handleLogin}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Text className="font-poppins-bold text-base text-white">
                    Login
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Footer */}
          <View className="items-center px-4 mt-8">
            <View className="flex-row items-center justify-center">
              <Text className="font-poppins text-[13px] leading-[18px] text-slate-500">
                Prefer a faster way?{' '}
              </Text>
              <TouchableOpacity
                activeOpacity={0.7}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                onPress={handleUseSSO}
              >
                <Text className="font-poppins-bold text-brand">
                  Use College SSO
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
