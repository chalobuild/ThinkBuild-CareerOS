import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { useEffect } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../../components/AppHeader';
import ProfileReadinessRing from '../../components/ProfileReadinessRing';
import { useHomeStore } from '../../stores/homeStore';
import type { BadgeTone, HomeKpiItem } from '../../types/home';

cssInterop(SafeAreaView, { className: 'style' });

const BADGE_STYLES: Record<BadgeTone, { bg: string; text: string }> = {
  emerald: { bg: 'bg-emerald-100', text: 'text-emerald-700' },
  purple: { bg: 'bg-purple-100', text: 'text-[#6d28d9]' },
  amber: { bg: 'bg-amber-100', text: 'text-amber-800' },
  orange: { bg: 'bg-orange-100', text: 'text-orange-700' },
};

function StatusBadge({ text, tone }: { text: string; tone: BadgeTone }) {
  const style = BADGE_STYLES[tone];
  return (
    <View className={`${style.bg} rounded-full px-2.5 py-0.5 self-start`}>
      <Text className={`font-poppins-semibold text-[10px] leading-4 ${style.text}`}>
        {text}
      </Text>
    </View>
  );
}

function KpiCard({
  item,
  onPress,
}: {
  item: HomeKpiItem;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      className="flex-1 bg-white rounded-2xl border border-slate-100 p-4"
    >
      <Text className="font-poppins-medium text-xs text-slate-500">{item.label}</Text>

      {item.badgePosition === 'below' ? (
        <View className="mt-1">
          <Text className="font-poppins-bold text-[26px] leading-8 text-slate-900">
            {item.value}
          </Text>
          <View className="mt-1">
            <StatusBadge text={item.badgeText} tone={item.badgeTone} />
          </View>
        </View>
      ) : (
        <View className="flex-row items-center mt-1">
          <Text className="font-poppins-bold text-[26px] leading-8 text-slate-900 mr-2">
            {item.value}
          </Text>
          <StatusBadge text={item.badgeText} tone={item.badgeTone} />
        </View>
      )}

      <Text className="font-poppins text-[11px] text-slate-500 mt-2">
        {item.subtitle}
      </Text>
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const {
    batchStatus,
    greetingName,
    degree,
    collegeBatch,
    subtitle,
    kpis,
    readinessIndex,
    matchedJobsCount,
    tacieCopilot,
    nextBestActions,
    upcomingEvents,
    fetchHome,
  } = useHomeStore();

  useEffect(() => {
    void fetchHome();
  }, [fetchHome]);

  const navigateOrAlert = (route?: string, fallbackTitle = 'Action', fallbackMsg = '') => {
    if (route) {
      router.push(route as any);
    } else {
      Alert.alert(fallbackTitle, fallbackMsg);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Top App Bar ── */}
        <AppHeader />

        <View className="px-4 pt-2">
          {/* ── Greeting & Batch Status ── */}
          <View className="mb-5">
            <View className="bg-emerald-100 rounded-full px-2.5 py-1 self-start flex-row items-center mb-2.5">
              <View className="w-1.5 h-1.5 rounded-full bg-emerald-600 mr-1.5" />
              <Text className="font-poppins-semibold text-[11px] text-emerald-700">
                {batchStatus}
              </Text>
            </View>

            <Text className="font-poppins-bold text-[24px] leading-8 text-slate-900">
              Good morning, {greetingName}
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push('/academics' as any)}
              className="flex-row items-center flex-wrap mt-0.5"
            >
              <Text className="font-poppins-medium text-xs text-[#6d28d9] underline">
                {degree}
              </Text>
              <Text className="font-poppins-medium text-xs text-[#6d28d9]">
                {' '}· {collegeBatch}
              </Text>
            </TouchableOpacity>

            <Text className="font-poppins text-xs text-slate-500 mt-1.5 leading-4">
              {subtitle}
            </Text>
          </View>

          {/* ── 2x2 KPI Grid ── */}
          <View className="gap-3 mb-4">
            <View className="flex-row gap-3">
              {kpis.slice(0, 2).map((item) => (
                <KpiCard
                  key={item.id}
                  item={item}
                  onPress={() => navigateOrAlert(item.route, item.label, item.subtitle)}
                />
              ))}
            </View>
            <View className="flex-row gap-3">
              {kpis.slice(2, 4).map((item) => (
                <KpiCard
                  key={item.id}
                  item={item}
                  onPress={() => navigateOrAlert(item.route, item.label, item.subtitle)}
                />
              ))}
            </View>
          </View>

          {/* ── Career Readiness Index Card ── */}
          <View className="bg-white rounded-2xl border border-slate-100 p-4 mb-4">
            <View className="bg-purple-50 rounded-full px-2.5 py-1 self-start mb-2">
              <Text className="font-poppins-semibold text-[10px] text-[#6d28d9]">
                {readinessIndex.verifiedBy}
              </Text>
            </View>

            <Text className="font-poppins-bold text-[17px] text-slate-900 mb-3">
              {readinessIndex.title}
            </Text>

            {/* Inner Tier Summary Box */}
            <View className="bg-[#f5f3ff] rounded-2xl p-3.5 flex-row items-center mb-4">
              <ProfileReadinessRing
                percentage={readinessIndex.score}
                size={56}
                strokeWidth={5.5}
                trackColor="#e2e8f0"
                fillColor="#6d28d9"
                textColor="#0f172a"
              />
              <View className="flex-1 ml-3.5">
                <Text className="font-poppins-bold text-xs text-slate-900">
                  {readinessIndex.tierTitle}
                </Text>
                <Text className="font-poppins text-[11px] text-slate-500 mt-0.5 leading-4">
                  {readinessIndex.tierSubtitle}
                </Text>
              </View>
            </View>

            {/* 5 Breakdown Progress Bars */}
            <View className="gap-3">
              {readinessIndex.breakdown.map((bar) => {
                const fillHex = bar.tone === 'amber' ? '#d97706' : '#6d28d9';
                return (
                  <View key={bar.id}>
                    <View className="flex-row items-center justify-between mb-1.5">
                      <View className="flex-row items-center flex-1 pr-2">
                        <Text className="font-poppins-medium text-xs text-slate-700">
                          {bar.label}
                        </Text>
                        {bar.statusPill ? (
                          <View className="bg-amber-100 rounded-full px-2 py-0.5 ml-2">
                            <Text className="font-poppins-semibold text-[10px] text-amber-800">
                              {bar.statusPill}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text className="font-poppins-bold text-xs text-slate-900">
                        {bar.percentage}%
                      </Text>
                    </View>
                    <View className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                      <View
                        style={{
                          width: `${bar.percentage}%`,
                          backgroundColor: fillHex,
                        }}
                        className="h-full rounded-full"
                      />
                    </View>
                  </View>
                );
              })}
            </View>

            {/* Footer Link */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push('/skills-matrix' as any)}
              className="flex-row items-center justify-between pt-3.5 mt-4 border-t border-slate-100"
            >
              <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                {readinessIndex.footerLinkLabel}
              </Text>
              <MaterialCommunityIcons name="arrow-right" size={16} color="#6d28d9" />
            </TouchableOpacity>
          </View>

          {/* ── Primary Action Row ── */}
          <View className="flex-row gap-3 mb-4">
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(dashboard)/jobs' as any)}
              className="flex-1 bg-[#6d28d9] rounded-xl py-3.5 px-3 items-center justify-center"
            >
              <Text className="font-poppins-semibold text-xs text-white">
                Explore {matchedJobsCount} matched jobs
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                Alert.alert(
                  'Ask TACIE',
                  'TACIE Career Copilot is ready to help with interview prep, resume reviews, and skill gaps.'
                )
              }
              className="flex-1 bg-white border border-slate-200 rounded-xl py-3.5 px-3 items-center justify-center"
            >
              <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                Ask TACIE
              </Text>
            </TouchableOpacity>
          </View>

          {/* ── TACIE Career Copilot Card ── */}
          <View className="bg-[#f5f3ff] border border-purple-200/80 rounded-2xl p-4 mb-5">
            <View className="flex-row items-center">
              <View className="w-10 h-10 rounded-xl bg-[#6d28d9] items-center justify-center mr-3">
                <MaterialCommunityIcons name="star-four-points" size={18} color="#ffffff" />
              </View>
              <View className="flex-1">
                <Text className="font-poppins-bold text-sm text-slate-900">
                  {tacieCopilot.title}
                </Text>
                <Text className="font-poppins-medium text-[11px] text-[#6d28d9]">
                  {tacieCopilot.subtitle}
                </Text>
              </View>
            </View>

            <Text className="font-poppins text-xs text-slate-600 leading-5 mt-3">
              {tacieCopilot.roleContext}{' '}
              <Text className="font-poppins-bold text-slate-900">
                {tacieCopilot.focusTopic}
              </Text>{' '}
              could lift your match from{' '}
              <Text className="font-poppins-bold text-[#6d28d9]">
                {tacieCopilot.liftText}
              </Text>
              .
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/coding-lab' as any)}
              className="bg-[#6d28d9] rounded-xl py-3 items-center justify-center mt-3.5"
            >
              <Text className="font-poppins-semibold text-xs text-white">
                {tacieCopilot.primaryCta}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/resume-studio' as any)}
              className="bg-white border border-purple-200 rounded-xl py-3 items-center justify-center mt-2.5"
            >
              <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                {tacieCopilot.secondaryCta}
              </Text>
            </TouchableOpacity>
          </View>

          {/* ── Next best actions ── */}
          <View className="flex-row items-center justify-between mb-3">
            <Text className="font-poppins-bold text-[17px] text-slate-900">
              Next best actions
            </Text>
            <Text className="font-poppins-medium text-xs text-[#6d28d9]">
              Picked for you
            </Text>
          </View>

          <View className="gap-3 mb-5">
            {nextBestActions.map((action) => (
              <View
                key={action.id}
                className="bg-white rounded-2xl border border-slate-100 p-4"
              >
                <View className="flex-row items-center">
                  <View className="w-6 h-6 rounded-full bg-purple-100 items-center justify-center mr-2">
                    <Text className="font-poppins-bold text-[11px] text-[#6d28d9]">
                      {action.step}
                    </Text>
                  </View>
                  <StatusBadge text={action.badgeText} tone={action.badgeTone} />
                </View>

                <Text className="font-poppins-bold text-sm text-slate-900 mt-2.5">
                  {action.title}
                </Text>
                <Text className="font-poppins text-xs text-slate-500 mt-0.5 leading-4">
                  {action.subtitle}
                </Text>

                <View className="flex-row items-center mt-3.5">
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() =>
                      navigateOrAlert(action.primaryRoute, action.primaryLabel, action.title)
                    }
                    className="bg-[#6d28d9] rounded-xl px-4 py-2.5"
                  >
                    <Text className="font-poppins-semibold text-xs text-white">
                      {action.primaryLabel}
                    </Text>
                  </TouchableOpacity>

                  {action.secondaryInteractive ? (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() =>
                        Alert.alert(action.secondaryLabel, `${action.title} — ${action.subtitle}`)
                      }
                      className="ml-4 py-2"
                    >
                      <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                        {action.secondaryLabel}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <Text className="font-poppins text-xs text-slate-400 ml-3">
                      {action.secondaryLabel}
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>

          {/* ── Upcoming drives and events ── */}
          {upcomingEvents.length > 0 ? (
            <>
              <View className="flex-row items-center justify-between mb-3">
                <Text className="font-poppins-bold text-[17px] text-slate-900">
                  Upcoming drives and events
                </Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => router.push('/(dashboard)/applications' as any)}
                >
                  <Text className="font-poppins-medium text-xs text-[#6d28d9]">
                    Calendar
                  </Text>
                </TouchableOpacity>
              </View>

              <View className="gap-3">
                {upcomingEvents.map((event) => (
                  <TouchableOpacity
                    key={event.id}
                    activeOpacity={0.85}
                    onPress={() =>
                      navigateOrAlert(event.route, event.title, event.footerLinkLabel)
                    }
                    className="bg-white rounded-2xl border border-slate-100 p-4"
                  >
                    <View className="flex-row items-center justify-between">
                      <StatusBadge text={event.badgeText} tone={event.badgeTone} />
                      <Text className="font-poppins-medium text-xs text-slate-500">
                        {event.dateLabel}
                      </Text>
                    </View>

                    <Text className="font-poppins-bold text-sm text-slate-900 mt-2.5">
                      {event.title}
                    </Text>
                    <Text className="font-poppins text-xs text-slate-500 mt-0.5">
                      {event.subtitle}
                    </Text>

                    <View className="flex-row items-center justify-between pt-3 mt-3 border-t border-slate-100">
                      <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                        {event.footerLinkLabel}
                      </Text>
                      <MaterialCommunityIcons name="arrow-right" size={16} color="#6d28d9" />
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
