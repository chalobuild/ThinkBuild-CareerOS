import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';
import { useRouter } from 'expo-router';
import { useDriveStore } from '../stores/driveStore';
import type { DriveDetailTab } from '../types/drive';
import ProfileReadinessRing from '../components/ProfileReadinessRing';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

const DETAIL_TABS: { id: DriveDetailTab; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'eligibility', label: 'Eligibility' },
  { id: 'process', label: 'Process' },
  { id: 'company', label: 'Company' },
];

export default function DriveOverviewScreen() {
  const router = useRouter();

  const isBookmarked = useDriveStore((s) => s.isBookmarked);
  const toggleBookmark = useDriveStore((s) => s.toggleBookmark);
  const activeDetailTab = useDriveStore((s) => s.activeDetailTab);
  const setActiveDetailTab = useDriveStore((s) => s.setActiveDetailTab);
  const summary = useDriveStore((s) => s.summary);
  const keyDates = useDriveStore((s) => s.keyDates);
  const tabContent = useDriveStore((s) => s.tabContent);
  const applyData = useDriveStore((s) => s.applyData);

  const selectedResume =
    applyData.resumes.find((r) => r.id === applyData.selectedResumeId) ??
    applyData.resumes[0];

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
            Drives
          </Text>
        </TouchableOpacity>

        <View className="flex-row items-center">
          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 items-center justify-center mr-1"
            onPress={toggleBookmark}
          >
            <MaterialCommunityIcons
              name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={isBookmarked ? '#6d28d9' : '#475569'}
            />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 items-center justify-center"
            onPress={() => Alert.alert('Share', `Sharing ${summary.roleTitle} at ${summary.companyName}`)}
          >
            <MaterialCommunityIcons name="share-variant-outline" size={20} color="#475569" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 14, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Top Drive Info Card ── */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3.5">
          <View className="flex-row items-start mb-4">
            <View className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 items-center justify-center mr-3">
              <Text className="font-poppins-bold text-lg text-amber-600">
                {summary.companyInitial}
              </Text>
            </View>

            <View className="flex-1">
              <View className="flex-row flex-wrap items-center mb-1">
                <View className="bg-purple-50 rounded-md px-2 py-0.5 mr-1.5 mb-1">
                  <Text className="font-poppins-bold text-[10px] tracking-wider text-brand uppercase">
                    {summary.driveTag}
                  </Text>
                </View>
                <View className="bg-rose-50 rounded-md px-2 py-0.5 mb-1">
                  <Text className="font-poppins-semibold text-[10px] text-rose-600">
                    {summary.deadlineBadge}
                  </Text>
                </View>
              </View>

              <Text className="font-poppins-bold text-lg text-slate-900 leading-6">
                {summary.roleTitle}
              </Text>
              <Text className="font-poppins text-xs text-slate-500 mt-0.5">
                {summary.locationLine}
              </Text>
            </View>
          </View>

          {/* Stipend & Duration */}
          <View className="flex-row">
            <View className="flex-1 bg-[#f8f9fe] rounded-xl p-3 mr-2">
              <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-0.5">
                {summary.stipendLabel}
              </Text>
              <Text className="font-poppins-bold text-sm text-slate-900">
                {summary.stipendValue}
              </Text>
            </View>
            <View className="flex-1 bg-[#f8f9fe] rounded-xl p-3 ml-2">
              <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-0.5">
                {summary.durationLabel}
              </Text>
              <Text className="font-poppins-bold text-sm text-slate-900">
                {summary.durationValue}
              </Text>
            </View>
          </View>
        </View>

        {/* ── Purple Skill Match Banner ── */}
        <LinearGradient
          colors={['#5438d8', '#6d28d9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 20, padding: 14 }}
          className="w-full flex-row items-center mb-3.5 shadow-sm"
        >
          <ProfileReadinessRing
            percentage={summary.matchPercentage}
            size={48}
            strokeWidth={4}
          />

          <View className="flex-1 ml-3 mr-2">
            <Text className="font-poppins-bold text-xs text-white">
              {summary.skillsVerifiedCount} of {summary.skillsTotalCount} skills verified
            </Text>
            <Text className="font-poppins text-[11px] text-purple-200 mt-0.5 leading-4">
              {summary.gapSummaryText}
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            className="bg-white rounded-xl px-3.5 py-2"
            onPress={() => router.push('/drive-match' as any)}
          >
            <Text className="font-poppins-bold text-xs text-brand">View ›</Text>
          </TouchableOpacity>
        </LinearGradient>

        {/* ── Key Dates Card ── */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="font-poppins-bold text-[11px] tracking-wider text-slate-400 uppercase">
              KEY DATES
            </Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => Alert.alert('Calendar', 'Added drive dates to your calendar.')}
            >
              <Text className="font-poppins-semibold text-xs text-brand">
                Add to Calendar
              </Text>
            </TouchableOpacity>
          </View>

          {keyDates.map((kd, idx) => (
            <View
              key={kd.id}
              className={`flex-row items-center justify-between ${
                idx < keyDates.length - 1 ? 'mb-2' : ''
              }`}
            >
              <Text className="font-poppins-semibold text-xs text-slate-800">
                {kd.label}
              </Text>
              <Text className="font-poppins text-xs text-slate-500">{kd.value}</Text>
            </View>
          ))}
        </View>

        {/* ── Detail Tabs ── */}
        <View className="flex-row border-b border-slate-200 mb-4">
          {DETAIL_TABS.map((tab) => {
            const isActive = activeDetailTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.7}
                className={`flex-1 pb-2.5 items-center border-b-2 ${
                  isActive ? 'border-[#6d28d9]' : 'border-transparent'
                }`}
                onPress={() => setActiveDetailTab(tab.id)}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    isActive ? 'text-brand' : 'text-slate-500'
                  }`}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Tab Content ── */}
        {activeDetailTab === 'overview' ? (
          <View>
            <Text className="font-poppins text-xs text-slate-600 leading-5 mb-4">
              {tabContent.summaryText}
            </Text>

            <Text className="font-poppins-bold text-xs text-slate-900 mb-2.5">
              {tabContent.responsibilitiesHeading}
            </Text>

            {tabContent.responsibilities.map((item) => (
              <View key={item} className="flex-row items-start mb-2.5">
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={16}
                  color="#6d28d9"
                  style={{ marginTop: 2 }}
                />
                <Text className="font-poppins text-xs text-slate-600 leading-5 ml-2 flex-1">
                  {item}
                </Text>
              </View>
            ))}
          </View>
        ) : activeDetailTab === 'eligibility' ? (
          <View>
            {tabContent.eligibilityItems.map((item) => (
              <View key={item} className="flex-row items-start mb-2.5">
                <MaterialCommunityIcons
                  name="check-circle-outline"
                  size={16}
                  color="#059669"
                  style={{ marginTop: 2 }}
                />
                <Text className="font-poppins text-xs text-slate-700 leading-5 ml-2 flex-1">
                  {item}
                </Text>
              </View>
            ))}
          </View>
        ) : activeDetailTab === 'process' ? (
          <View>
            {tabContent.processSteps.map((step) => (
              <View
                key={step}
                className="bg-white rounded-xl border border-slate-200/70 p-3 mb-2.5"
              >
                <Text className="font-poppins-medium text-xs text-slate-800 leading-4">
                  {step}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text className="font-poppins text-xs text-slate-600 leading-5">
            {tabContent.companyDescription}
          </Text>
        )}
      </ScrollView>

      {/* ── Sticky Bottom Bar ── */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4 flex-row items-center justify-between">
        <View className="flex-1 mr-3">
          <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase">
            RESUME
          </Text>
          <Text className="font-poppins-bold text-xs text-slate-900" numberOfLines={1}>
            {selectedResume.fileName}
          </Text>
        </View>

        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-xl px-5 py-3 flex-row items-center shadow-sm"
          onPress={() => router.push('/drive-apply' as any)}
        >
          <MaterialCommunityIcons name="lightning-bolt-outline" size={16} color="#ffffff" />
          <Text className="font-poppins-bold text-xs text-white ml-1.5">Apply Now</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
