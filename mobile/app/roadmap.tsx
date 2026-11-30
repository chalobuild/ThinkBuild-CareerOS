import Svg, { Circle } from 'react-native-svg';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';
import { useRouter } from 'expo-router';
import { useRoadmapStore } from '../stores/roadmapStore';
import AppHeader from '../components/AppHeader';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

function ReadinessRingIcon({ percentage }: { percentage: number }) {
  const size = 50;
  const strokeWidth = 4.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (percentage / 100) * circumference;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#e2e8f0"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#6d28d9"
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${circumference - filled}`}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <MaterialCommunityIcons name="trending-up" size={20} color="#6d28d9" />
    </View>
  );
}

export default function RoadmapHomeScreen() {
  const router = useRouter();

  const roles = useRoadmapStore((s) => s.roles);
  const selectedRoleId = useRoadmapStore((s) => s.selectedRoleId);
  const benchmarks = useRoadmapStore((s) => s.benchmarks);
  const selectedBenchmarkId = useRoadmapStore((s) => s.selectedBenchmarkId);
  const initDraftGoal = useRoadmapStore((s) => s.initDraftGoal);

  const readiness = useRoadmapStore((s) => s.readiness);
  const recommendedNext = useRoadmapStore((s) => s.recommendedNext);
  const completedCollapsed = useRoadmapStore((s) => s.completedCollapsed);
  const toggleCompletedCollapsed = useRoadmapStore((s) => s.toggleCompletedCollapsed);
  const completedSummaryLabel = useRoadmapStore((s) => s.completedSummaryLabel);
  const completedMilestones = useRoadmapStore((s) => s.completedMilestones);
  const activeStage = useRoadmapStore((s) => s.activeStage);

  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];
  const activeBenchmark =
    benchmarks.find((b) => b.id === selectedBenchmarkId) ?? benchmarks[0];

  const verifiedCount = activeStage.topics.filter((t) => t.verified).length;
  const totalTopics = activeStage.topics.length;
  const stagePct = Math.round((verifiedCount / totalTopics) * 100);

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      <AppHeader />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Screen Title */}
        <Text className="font-poppins-bold text-2xl text-slate-900 mt-1 mb-3.5">
          Your Roadmap
        </Text>

        {/* ── Target Goal Card ── */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3 flex-row items-center justify-between">
          <View className="flex-1 mr-3">
            <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-0.5">
              TARGET GOAL
            </Text>
            <Text className="font-poppins-bold text-sm text-slate-900">
              {activeRole.label}{' '}
              <Text className="text-slate-400">·</Text>{' '}
              <Text className="text-brand">{activeBenchmark.shortLabel}</Text>
            </Text>
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            className="bg-slate-100 rounded-xl px-3.5 py-2"
            onPress={() => {
              initDraftGoal();
              router.push('/roadmap-goal' as any);
            }}
          >
            <Text className="font-poppins-semibold text-xs text-slate-700">Edit</Text>
          </TouchableOpacity>
        </View>

        {/* ── Overall Readiness Card ── */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4 flex-row items-center justify-between">
          <View className="flex-1 mr-3">
            <Text className="font-poppins text-xs text-slate-500 mb-1">
              {readiness.label}
            </Text>
            <View className="flex-row items-center mb-1">
              <Text className="font-poppins-bold text-3xl text-slate-900 mr-2.5">
                {readiness.percentage}%
              </Text>
              <View className="bg-emerald-50 rounded-full px-2.5 py-0.5">
                <Text className="font-poppins-semibold text-[11px] text-emerald-700">
                  {readiness.statusBadge}
                </Text>
              </View>
            </View>
            <Text className="font-poppins text-[11px] text-slate-400">
              {readiness.subtitle}
            </Text>
          </View>

          <ReadinessRingIcon percentage={readiness.percentage} />
        </View>

        {/* ── Recommended Next Hero Card ── */}
        <LinearGradient
          colors={['#5438d8', '#6d28d9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 22, padding: 18 }}
          className="w-full mb-5 shadow-md"
        >
          <View className="flex-row items-center bg-white/15 self-start rounded-full px-3 py-1 mb-3">
            <MaterialCommunityIcons name="creation" size={12} color="#ffffff" />
            <Text className="font-poppins-semibold text-[11px] text-white ml-1.5">
              {recommendedNext.badgeText}
            </Text>
          </View>

          <Text className="font-poppins-bold text-base text-white mb-1.5">
            {recommendedNext.title}
          </Text>

          <Text className="font-poppins text-xs text-purple-100 leading-4 mb-4">
            {recommendedNext.description}
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
            className="bg-white rounded-2xl py-3 items-center shadow-sm"
            onPress={() => router.push('/roadmap-stage' as any)}
          >
            <Text className="font-poppins-bold text-xs text-brand">
              {recommendedNext.ctaLabel}
            </Text>
          </TouchableOpacity>
        </LinearGradient>

        {/* ── Milestones Section ── */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="font-poppins-bold text-base text-slate-900">Milestones</Text>
          <Text className="font-poppins text-[11px] text-slate-400">
            Tap a stage for details
          </Text>
        </View>

        {/* Completed Stages Accordion */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3">
          <TouchableOpacity
            activeOpacity={0.7}
            className="flex-row items-center justify-between"
            onPress={toggleCompletedCollapsed}
          >
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-6 h-6 rounded-full bg-emerald-50 items-center justify-center mr-2.5">
                <MaterialCommunityIcons name="check" size={14} color="#059669" />
              </View>
              <Text className="font-poppins-semibold text-xs text-slate-700">
                {completedSummaryLabel}
              </Text>
            </View>
            <MaterialCommunityIcons
              name={completedCollapsed ? 'chevron-down' : 'chevron-up'}
              size={20}
              color="#94a3b8"
            />
          </TouchableOpacity>

          {!completedCollapsed ? (
            <View className="mt-3 pt-3 border-t border-slate-100">
              {completedMilestones.map((ms, idx) => (
                <View
                  key={ms.id}
                  className={`flex-row items-center justify-between ${
                    idx < completedMilestones.length - 1 ? 'mb-2' : ''
                  }`}
                >
                  <Text className="font-poppins text-xs text-slate-500 flex-1 mr-2">
                    {ms.title}
                  </Text>
                  <Text className="font-poppins-bold text-xs text-emerald-600">
                    {ms.percentage}%
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        {/* Active Stage Card */}
        <TouchableOpacity
          activeOpacity={0.8}
          className="bg-white rounded-2xl border border-purple-200 shadow-sm p-4"
          onPress={() => router.push('/roadmap-stage' as any)}
        >
          <View className="flex-row items-center justify-between mb-1.5">
            <View className="bg-purple-50 rounded-md px-2 py-0.5">
              <Text className="font-poppins-bold text-[10px] tracking-wider text-brand uppercase">
                {activeStage.stageBadge}
              </Text>
            </View>
            <Text className="font-poppins-bold text-xs text-brand">{stagePct}%</Text>
          </View>

          <Text className="font-poppins-bold text-sm text-slate-900 mb-3">
            {activeStage.title}
          </Text>

          <View className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden mb-3">
            <View
              className="h-full bg-brand rounded-full"
              style={{ width: `${stagePct}%` }}
            />
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="font-poppins text-xs text-slate-400">
              {verifiedCount} of {totalTopics} topics done
            </Text>
            <Text className="font-poppins-bold text-xs text-brand">
              View checklist ›
            </Text>
          </View>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
