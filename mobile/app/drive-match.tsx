import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useDriveStore } from '../stores/driveStore';

export default function DriveMatchScreen() {
  const router = useRouter();
  const summary = useDriveStore((s) => s.summary);
  const matchDetails = useDriveStore((s) => s.matchDetails);

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      {/* ── Header ── */}
      <View className="flex-row items-center justify-between px-4 pt-2 pb-3 bg-white border-b border-slate-100">
        <TouchableOpacity
          activeOpacity={0.7}
          className="flex-row items-center"
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color="#0f172a" />
          <Text className="font-poppins-semibold text-sm text-slate-800 ml-1.5">
            {summary.shortTitle}
          </Text>
        </TouchableOpacity>

        <View className="bg-purple-50 rounded-full px-3 py-1">
          <Text className="font-poppins-bold text-xs text-brand">TACIE Match</Text>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Profile Match Score Card ── */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4 flex-row items-center justify-between">
          <View className="flex-1 mr-3">
            <Text className="font-poppins text-xs text-slate-500 mb-1">
              {matchDetails.scoreLabel}
            </Text>
            <View className="flex-row items-center mb-1">
              <Text className="font-poppins-bold text-3xl text-slate-900 mr-2.5">
                {matchDetails.scorePercentage}%
              </Text>
              <View className="bg-emerald-50 rounded-full px-2.5 py-0.5">
                <Text className="font-poppins-semibold text-[11px] text-emerald-700">
                  {matchDetails.matchTierBadge}
                </Text>
              </View>
            </View>
            <Text className="font-poppins text-[11px] text-slate-400">
              {matchDetails.comparisonText}
            </Text>
          </View>

          <View className="w-11 h-11 rounded-2xl bg-purple-50 items-center justify-center">
            <MaterialCommunityIcons name="creation" size={22} color="#6d28d9" />
          </View>
        </View>

        {/* ── Skill Gap Identified Card ── */}
        <View className="bg-amber-50/70 rounded-2xl border border-amber-200/80 p-4 mb-4">
          <View className="flex-row items-center justify-between mb-1.5">
            <Text className="font-poppins-bold text-sm text-slate-900">
              {matchDetails.gapTitle}
            </Text>
            <Text className="font-poppins-semibold text-[11px] text-amber-700">
              {matchDetails.gapPrepTime}
            </Text>
          </View>

          <Text className="font-poppins text-xs text-slate-600 leading-4 mb-3.5">
            {matchDetails.gapDescription}
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            className="bg-[#0f172a] rounded-xl py-3 flex-row items-center justify-center"
            onPress={() =>
              Alert.alert('Docker Module', `Starting ${matchDetails.gapActionLabel}...`)
            }
          >
            <MaterialCommunityIcons name="school-outline" size={16} color="#ffffff" />
            <Text className="font-poppins-bold text-xs text-white ml-2">
              {matchDetails.gapActionLabel}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Verified Skills Card ── */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="font-poppins-bold text-[11px] tracking-wider text-slate-400 uppercase">
              {matchDetails.verifiedHeading}
            </Text>
            <Text className="font-poppins-bold text-xs text-brand">
              {matchDetails.verifiedScoreBadge}
            </Text>
          </View>

          <View className="flex-row flex-wrap">
            {matchDetails.verifiedSkills.map((skill) => (
              <View
                key={skill}
                className="flex-row items-center bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-1.5 mr-2 mb-2"
              >
                <MaterialCommunityIcons name="check" size={13} color="#059669" />
                <Text className="font-poppins-medium text-xs text-slate-800 ml-1.5">
                  {skill}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* ── Sticky Bottom CTA ── */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4">
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-2xl py-3.5 items-center shadow-sm"
          onPress={() => router.push('/drive-apply' as any)}
        >
          <Text className="font-poppins-bold text-xs text-white">
            Continue to Apply
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
