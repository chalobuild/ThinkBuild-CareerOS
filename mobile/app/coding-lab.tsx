import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';
import { useRouter, useSegments } from 'expo-router';
import { useCodingLabStore } from '../stores/codingLabStore';
import type { CodingLabTab } from '../types/codingLab';
import CodingLabPracticeView from '../components/CodingLabPracticeView';
import CodingLabAssessmentsView from '../components/CodingLabAssessmentsView';
import CodingLabProgressView from '../components/CodingLabProgressView';
import AppHeader from '../components/AppHeader';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

const TABS: { id: CodingLabTab; label: string }[] = [
  { id: 'practice', label: 'Practice' },
  { id: 'assessments', label: 'Assessments' },
  { id: 'progress', label: 'Progress' },
];

export default function CodingLabScreen() {
  const router = useRouter();
  const segments = useSegments();
  const isTabScreen = segments[0] === '(dashboard)';

  const activeTab = useCodingLabStore((s) => s.activeTab);
  const setActiveTab = useCodingLabStore((s) => s.setActiveTab);

  const prepHero = useCodingLabStore((s) => s.prepHero);
  const toggleChecklistStep = useCodingLabStore((s) => s.toggleChecklistStep);
  const recommendedHeading = useCodingLabStore((s) => s.recommendedHeading);
  const recommendedBadge = useCodingLabStore((s) => s.recommendedBadge);
  const recommendedProblems = useCodingLabStore((s) => s.recommendedProblems);
  const browseTotalCount = useCodingLabStore((s) => s.browseTotalCount);
  const browseSolvedCount = useCodingLabStore((s) => s.browseSolvedCount);
  const browseSearchQuery = useCodingLabStore((s) => s.browseSearchQuery);
  const setBrowseSearchQuery = useCodingLabStore((s) => s.setBrowseSearchQuery);
  const browseProblems = useCodingLabStore((s) => s.browseProblems);

  const assessmentBanners = useCodingLabStore((s) => s.assessmentBanners);
  const upcomingAssessment = useCodingLabStore((s) => s.upcomingAssessment);
  const skillTestsHeading = useCodingLabStore((s) => s.skillTestsHeading);
  const skillTestsSubheading = useCodingLabStore((s) => s.skillTestsSubheading);
  const skillTests = useCodingLabStore((s) => s.skillTests);

  const totalSolved = useCodingLabStore((s) => s.totalSolved);
  const totalProblems = useCodingLabStore((s) => s.totalProblems);
  const difficultyStats = useCodingLabStore((s) => s.difficultyStats);
  const topicStrengthHeading = useCodingLabStore((s) => s.topicStrengthHeading);
  const topicStrengthPeriod = useCodingLabStore((s) => s.topicStrengthPeriod);
  const topicStrengths = useCodingLabStore((s) => s.topicStrengths);
  const weakestTopic = useCodingLabStore((s) => s.weakestTopic);
  const streak = useCodingLabStore((s) => s.streak);
  const toggleShowBatchRank = useCodingLabStore((s) => s.toggleShowBatchRank);
  const setHandoffContext = useCodingLabStore((s) => s.setHandoffContext);

  const progressPct = Math.round(
    (prepHero.stepsCompleted / prepHero.stepsTotal) * 100,
  );

  const openHandoff = (title: string, schedule: string) => {
    setHandoffContext(title, schedule);
    router.push('/assessment-handoff' as any);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      <View className="-mx-0">
        <AppHeader onSearchPress={() => setActiveTab('practice')} />
      </View>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Section Title ── */}
        <View className="flex-row items-center pt-1 pb-3">
          {!isTabScreen ? (
            <TouchableOpacity
              activeOpacity={0.7}
              className="w-8 h-8 rounded-full bg-white border border-slate-200 items-center justify-center mr-2.5"
              onPress={() => router.back()}
            >
              <MaterialCommunityIcons name="chevron-left" size={20} color="#0f172a" />
            </TouchableOpacity>
          ) : null}
          <Text className="font-poppins-bold text-xl text-slate-900">Coding Lab</Text>
          <View className="ml-2 flex-row items-center bg-purple-100 rounded-full px-2.5 py-0.5">
            <MaterialCommunityIcons name="creation" size={11} color="#6d28d9" />
            <Text className="font-poppins-bold text-[10px] text-brand ml-1">TACIE</Text>
          </View>
        </View>

        {/* ── Hero Prep Card (shown at top of Practice tab, matching screenshot) ── */}
        {activeTab === 'practice' ? (
          <LinearGradient
            colors={['#4C1D95', '#6D28D9']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 22, padding: 18 }}
            className="w-full mb-4 shadow-md"
          >
            {/* Top Meta */}
            <View className="flex-row items-start justify-between mb-2">
              <Text className="font-poppins-bold text-[10px] tracking-wider text-purple-200 uppercase flex-1 mr-2">
                {prepHero.badgeLabel}
              </Text>
              <Text className="font-poppins-semibold text-[11px] text-white text-right">
                {prepHero.scheduleLabel}
              </Text>
            </View>

            <Text className="font-poppins-bold text-lg text-white mb-0.5">
              {prepHero.stepsCompleted} of {prepHero.stepsTotal} steps done
            </Text>
            <Text className="font-poppins text-xs text-purple-200 mb-3">
              {prepHero.weakSpotsText}
            </Text>

            {/* Progress Bar */}
            <View className="h-1.5 w-full bg-white/20 rounded-full overflow-hidden mb-3.5">
              <View
                className="h-full bg-white rounded-full"
                style={{ width: `${progressPct}%` }}
              />
            </View>

            {/* Checklist */}
            <View className="mb-4">
              {prepHero.steps.map((step) => (
                <TouchableOpacity
                  key={step.id}
                  activeOpacity={0.75}
                  className="flex-row items-center mb-1.5"
                  onPress={() => toggleChecklistStep(step.id)}
                >
                  <MaterialCommunityIcons
                    name={step.completed ? 'check-circle' : 'circle-outline'}
                    size={16}
                    color={step.completed ? '#ffffff' : '#ddd6fe'}
                  />
                  <Text
                    className={`font-poppins text-xs ml-2 ${
                      step.completed ? 'text-white font-poppins-medium' : 'text-purple-100'
                    }`}
                  >
                    {step.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Action Buttons */}
            <View className="flex-row items-center">
              <TouchableOpacity
                activeOpacity={0.85}
                className="flex-1 bg-white rounded-xl py-2.5 items-center mr-2.5"
                onPress={() =>
                  Alert.alert('Continue Prep', 'Opening next recommended problem...')
                }
              >
                <Text className="font-poppins-bold text-xs text-brand">
                  {prepHero.primaryCtaLabel}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                className="flex-1 bg-white/15 border border-white/30 rounded-xl py-2.5 items-center"
                onPress={() => openHandoff('Amazon SDE-1 mock', 'Tomorrow 9:30 AM · 70 min')}
              >
                <Text className="font-poppins-bold text-xs text-white">
                  {prepHero.secondaryCtaLabel}
                </Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        ) : null}

        {/* ── Segmented Tabs ── */}
        <View className="flex-row bg-[#edeff7] p-1 rounded-2xl mb-4">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                activeOpacity={0.7}
                className={`flex-1 py-2 rounded-xl items-center justify-center ${
                  isActive ? 'bg-white shadow-sm' : ''
                }`}
                onPress={() => setActiveTab(tab.id)}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    isActive ? 'text-slate-900' : 'text-slate-500'
                  }`}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Tab Views ── */}
        {activeTab === 'practice' ? (
          <CodingLabPracticeView
            recommendedHeading={recommendedHeading}
            recommendedBadge={recommendedBadge}
            recommendedProblems={recommendedProblems}
            browseTotalCount={browseTotalCount}
            browseSolvedCount={browseSolvedCount}
            browseSearchQuery={browseSearchQuery}
            browseProblems={browseProblems}
            onSearchChange={setBrowseSearchQuery}
            onProblemPress={(title) =>
              Alert.alert('Coding Problem', `Opening "${title}" in editor...`)
            }
            onFilterPress={() =>
              Alert.alert('Filter', 'Filter by difficulty, topic, or company')
            }
          />
        ) : activeTab === 'assessments' ? (
          <CodingLabAssessmentsView
            banners={assessmentBanners}
            upcoming={upcomingAssessment}
            skillTestsHeading={skillTestsHeading}
            skillTestsSubheading={skillTestsSubheading}
            skillTests={skillTests}
            onGetLink={openHandoff}
          />
        ) : (
          <CodingLabProgressView
            totalSolved={totalSolved}
            totalProblems={totalProblems}
            difficultyStats={difficultyStats}
            topicStrengthHeading={topicStrengthHeading}
            topicStrengthPeriod={topicStrengthPeriod}
            topicStrengths={topicStrengths}
            weakestTopic={weakestTopic}
            streak={streak}
            onPracticeWeakest={() => setActiveTab('practice')}
            onToggleBatchRank={toggleShowBatchRank}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
