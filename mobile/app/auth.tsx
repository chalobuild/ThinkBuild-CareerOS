import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { LOGIN_OPTIONS } from '../constants/authConstants';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

export default function LoginPage() {
  const router = useRouter();

  const handleLoginClick = (option: LOGIN_OPTIONS) => {
    setTimeout(() => {
      router.replace(option === LOGIN_OPTIONS.SSO ? '/sso' : '/login');
    }, 120);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]">
      <View className="flex-1 w-full max-w-[420px] self-center px-4 pt-4">
        {/* Header */}
        <View className="flex-row items-center justify-between mb-4 px-1">
          <View className="flex-row items-center">
            <Text className="ml-2.5 text-[#7C3AED] font-poppins-bold text-[22px] leading-7 text-slate-900">
              Career<Text className="text-black">OS</Text>
            </Text>
          </View>

          <View className="bg-[#ede9fe] px-2.5 py-1.5 rounded-2xl flex-row items-center">
            <Ionicons name="sparkles" size={12} color="#6d28d9" style={{ marginRight: 4 }} />
            <Text className="font-poppins-semibold text-xs leading-4 text-[#6d28d9]">
              Powered by TACIE
            </Text>
          </View>
        </View>

        {/* Hero Card */}
        <LinearGradient
          colors={['#4C1D95', '#6D28D9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          className="w-full rounded-[20px] px-5 py-5 shadow-lg shadow-purple-900/30"
        >
          <View className="self-start rounded-2xl bg-white/20 px-3 py-1 mb-3">
            <Text className="font-poppins-semibold text-xs leading-4 text-white">
              Campus placements, simplified
            </Text>
          </View>

          <Text className="font-poppins-bold text-2xl leading-[30px] text-white mb-2">
            Welcome to CareerOS
          </Text>

          <Text className="font-poppins text-[13px] leading-[18px] text-purple-100">
            Track interview schedules, assessments and{'\n'}
            verified drive status in one place.
          </Text>
        </LinearGradient>

        {/* Section Title */}
        <Text className="font-poppins-bold text-[17px] leading-[22px] text-slate-900 mt-6 mb-3 px-0.5">
          Choose how to log in
        </Text>

        {/* SSO Card */}
        <TouchableOpacity
          activeOpacity={0.7}
          className="rounded-2xl border-[1.5px] border-purple-400 bg-[#f8f7ff] flex-row items-center p-3.5 shadow-sm shadow-purple-500/10"
          onPress={() => handleLoginClick(LOGIN_OPTIONS.SSO)}
        >
          <View className="w-11 h-11 rounded-xl bg-[#ede9fe] items-center justify-center">
            <MaterialCommunityIcons
              name="school-outline"
              size={24}
              color="#5438d8"
            />
          </View>

          <View className="flex-1 ml-3">
            <View>
              <Text className="font-poppins-bold text-[15px] leading-5 text-slate-900">
                Continue with
              </Text>
              <View className="flex-row items-center">
                <Text className="font-poppins-bold text-[15px] leading-5 text-slate-900">
                  College SSO
                </Text>
                <View className="ml-2 rounded-xl bg-emerald-100 px-2 py-0.5">
                  <Text className="font-poppins-semibold text-[11px] leading-3.5 text-emerald-700">
                    Fastest
                  </Text>
                </View>
              </View>
            </View>
            <Text className="font-poppins text-xs leading-4 text-slate-500 mt-1">
              Sign in with your college account.{'\n'}
              No code needed.
            </Text>
          </View>

          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color="#64748b"
          />
        </TouchableOpacity>

        {/* Email Card */}
        <TouchableOpacity
          activeOpacity={0.7}
          className="rounded-2xl border border-slate-200 bg-white flex-row items-center p-3.5 mt-3 shadow-sm"
          onPress={() => handleLoginClick(LOGIN_OPTIONS.MANUAL_LOGIN)}
        >
          <View className="w-11 h-11 rounded-xl bg-[#ede9fe] items-center justify-center">
            <MaterialCommunityIcons
              name="email-outline"
              size={24}
              color="#5438d8"
            />
          </View>

          <View className="flex-1 ml-3">
            <Text className="font-poppins-bold text-[15px] leading-5 text-slate-900">
              Login with Email
            </Text>
            <Text className="font-poppins text-xs leading-4 text-slate-500 mt-1">
              Use your email, password and{'\n'}
              college code.
            </Text>
          </View>

          <MaterialCommunityIcons
            name="chevron-right"
            size={20}
            color="#64748b"
          />
        </TouchableOpacity>
      </View>

      {/* Footer */}
      <View className="items-center pb-5 px-4 mt-auto">
        <Text className="text-center font-poppins text-[13px] leading-[18px] text-slate-500">
          Need help signing in?{' '}
          <TouchableOpacity activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text className="font-poppins-bold text-brand">
              Contact your TPO cell
            </Text>
          </TouchableOpacity>
        </Text>

        <Text className="mt-2 text-center font-poppins text-[11px] leading-4 text-slate-400">
          By continuing you agree to our{' '}
          <Text className="underline text-slate-500">Terms</Text> and{' '}
          <Text className="underline text-slate-500">Privacy Policy</Text>.
        </Text>
      </View>
    </SafeAreaView>
  );
}
