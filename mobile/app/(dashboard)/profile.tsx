import { useEffect } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';
import { useRouter } from 'expo-router';
import { useProfileStore } from '../../stores/profileStore';
import ProfileReadinessRing from '../../components/ProfileReadinessRing';
import AppHeader from '../../components/AppHeader';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

const menuRoutes: Record<string, string> = {
  skills: '/skills-matrix',
  academics: '/academics',
  resume: '/resume-studio',
};

export default function ProfileScreen() {
  const router = useRouter();
  const user = useProfileStore((s) => s.user);
  const readiness = useProfileStore((s) => s.readiness);
  const stats = useProfileStore((s) => s.stats);
  const verification = useProfileStore((s) => s.verification);
  const focusSkill = useProfileStore((s) => s.focusSkill);
  const menuItems = useProfileStore((s) => s.menuItems);
  const fetchProfile = useProfileStore((s) => s.fetchProfile);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  const handleAction = (title: string, msg: string) => {
    Alert.alert(title, msg);
  };

  const handleMenuPress = (id: string, title: string) => {
    const route = menuRoutes[id];
    if (route) {
      router.push(route as any);
    } else {
      handleAction(title, `Opening ${title}...`);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <AppHeader />

        {/* ── User Info Section ── */}
        <View className="items-center mt-3 mb-4 px-4">
          {/* Avatar */}
          <View className="w-16 h-16 rounded-full bg-[#e2d9f3] items-center justify-center mb-3">
            <Text className="font-poppins-bold text-xl text-brand">{user.initials}</Text>
          </View>

          {/* Name + Edit Row */}
          <View className="flex-row items-center mb-1">
            <Text className="font-poppins-bold text-xl text-slate-900 mr-2">{user.name}</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => handleAction('Edit', 'Editing profile...')}
            >
              <MaterialCommunityIcons name="pencil-outline" size={16} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          {/* Degree · College · Year */}
          <Text className="font-poppins text-xs text-slate-500 mb-1.5">
            {user.degree} · {user.college} · {user.graduationYear}
          </Text>

          {/* Tier Badge */}
          <View className="bg-purple-100 rounded-full px-3 py-1">
            <Text className="font-poppins-semibold text-[11px] text-brand">
              {user.tierLabel} · {user.tierPercentile}
            </Text>
          </View>
        </View>

        {/* ── Profile Readiness Card ── */}
        <View className="px-4 mb-5">
          <LinearGradient
            colors={['#4C1D95', '#6D28D9']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 20, padding: 16 }}
            className="w-full flex-row items-center"
          >
            {/* Circular Progress */}
            <ProfileReadinessRing percentage={readiness.percentage} />

            {/* Text Content */}
            <View className="flex-1 ml-3.5">
              <Text className="font-poppins-bold text-[11px] tracking-wider text-purple-200 uppercase mb-1">
                Profile Readiness
              </Text>
              <Text className="font-poppins-semibold text-xs text-white leading-4">
                {readiness.nextStepLabel}
              </Text>
            </View>

            {/* Add Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              className="bg-white rounded-xl px-4 py-2 ml-2"
              onPress={() => handleAction('Add', 'Adding GitHub portfolio link...')}
            >
              <Text className="font-poppins-bold text-xs text-brand">
                {readiness.nextStepAction}
              </Text>
            </TouchableOpacity>
          </LinearGradient>
        </View>

        {/* ── Stats Row ── */}
        <View className="flex-row items-center justify-evenly px-4 mb-2">
          {stats.map((stat, index) => (
            <View key={stat.label} className="items-center flex-1">
              <Text className="font-poppins-bold text-xl text-slate-900">{stat.value}</Text>
              <Text className="font-poppins text-[10px] text-slate-500 mt-0.5">{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Verified Badge */}
        {verification.isVerified && (
          <View className="flex-row items-center justify-center mb-5">
            <MaterialCommunityIcons name="check-decagram" size={14} color="#6d28d9" />
            <Text className="font-poppins-semibold text-[11px] text-brand ml-1">
              {verification.label}
            </Text>
          </View>
        )}

        {/* ── Focus Skill Card ── */}
        <View className="mx-4 mb-4 bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
          <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-2">
            Focus Skill
          </Text>

          <View className="flex-row items-center justify-between">
            <View className="flex-1 mr-3">
              <Text className="font-poppins-bold text-base text-slate-900 mb-0.5">
                {focusSkill.title}
              </Text>
              <Text className="font-poppins text-xs text-slate-500 leading-4">
                {focusSkill.description}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              className="bg-[#17153a] rounded-2xl px-4 py-2.5"
              onPress={() => router.push('/coding-lab' as any)}
            >
              <Text className="font-poppins-bold text-xs text-white">
                {focusSkill.actionLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Menu Items ── */}
        <View className="mx-4 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          {menuItems.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.6}
              className={`flex-row items-center px-4 py-3.5 ${
                index < menuItems.length - 1 ? 'border-b border-slate-100' : ''
              }`}
              onPress={() => handleMenuPress(item.id, item.title)}
            >
              <View className="w-9 h-9 rounded-xl bg-purple-50 items-center justify-center mr-3">
                <MaterialCommunityIcons
                  name={item.icon as any}
                  size={18}
                  color="#6d28d9"
                />
              </View>
              <View className="flex-1">
                <Text className="font-poppins-bold text-sm text-slate-900">{item.title}</Text>
                <Text className="font-poppins text-xs text-slate-500">{item.subtitle}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color="#94a3b8" />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
