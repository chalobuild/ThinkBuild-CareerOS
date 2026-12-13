import { useEffect } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useOpportunitiesStore } from '../../stores/opportunitiesStore';
import { SHOW_MOCK } from '../../utils/env';
import AppHeader from '../../components/AppHeader';

export default function JobsScreen() {
  const router = useRouter();

  const searchQuery = useOpportunitiesStore((s) => s.searchQuery);
  const setSearchQuery = useOpportunitiesStore((s) => s.setSearchQuery);
  const activeCategory = useOpportunitiesStore((s) => s.activeCategory);
  const setActiveCategory = useOpportunitiesStore((s) => s.setActiveCategory);
  const categories = useOpportunitiesStore((s) => s.categories);
  const featured = useOpportunitiesStore((s) => s.featured);
  const toggleFeaturedSaved = useOpportunitiesStore((s) => s.toggleFeaturedSaved);
  const curated = useOpportunitiesStore((s) => s.curated);
  const toggleCuratedSaved = useOpportunitiesStore((s) => s.toggleCuratedSaved);
  const sortOptions = useOpportunitiesStore((s) => s.sortOptions);
  const selectedSort = useOpportunitiesStore((s) => s.selectedSort);
  const onlyEligible = useOpportunitiesStore((s) => s.onlyEligible);
  const initDraftFilters = useOpportunitiesStore((s) => s.initDraftFilters);
  const fetchJobs = useOpportunitiesStore((s) => s.fetchJobs);

  useEffect(() => {
    void fetchJobs();
  }, [fetchJobs]);

  const savedCount =
    (SHOW_MOCK && featured.isSaved ? 1 : 0) + curated.filter((c) => c.isSaved).length;

  const sortLabel =
    sortOptions.find((s) => s.id === selectedSort)?.label ?? 'Match %';

  const query = searchQuery.trim().toLowerCase();

  const showFeatured =
    SHOW_MOCK &&
    (activeCategory === 'All' ||
      activeCategory === 'Campus' ||
      activeCategory === 'Internships' ||
      (activeCategory === 'Saved' && featured.isSaved)) &&
    (!query ||
      featured.title.toLowerCase().includes(query) ||
      featured.subtitle.toLowerCase().includes(query));

  const filteredCurated = curated
    .filter((item) => {
      if (onlyEligible && !item.isEligible) return false;
      if (activeCategory === 'Saved' && !item.isSaved) return false;
      if (
        activeCategory !== 'All' &&
        activeCategory !== 'Saved' &&
        item.category !== activeCategory
      ) {
        return false;
      }
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.subtitle.toLowerCase().includes(query) ||
        item.skillsText.toLowerCase().includes(query)
      );
    })
    .sort((a, b) => {
      if (selectedSort === 'closing') return a.closingRank - b.closingRank;
      if (selectedSort === 'pay') return a.payRank - b.payRank;
      return b.matchScore - a.matchScore;
    });

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      <AppHeader
        rightPillLabel="+ Share Role"
        onRightPillPress={() => router.push('/jobs-share' as any)}
        hideSearch
        hideAvatar
      />

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Title Row ── */}
        <View className="flex-row items-baseline justify-between mt-1 mb-3">
          <Text className="font-poppins-bold text-2xl text-slate-900">
            Opportunities
          </Text>
          <Text className="font-poppins text-xs text-slate-400">
            {savedCount} saved
          </Text>
        </View>

        {/* ── Search & Filter Row ── */}
        <View className="flex-row items-center mb-3">
          <View className="flex-1 flex-row items-center bg-white border border-slate-200 rounded-xl px-3 h-10 mr-2">
            <MaterialCommunityIcons name="magnify" size={18} color="#94a3b8" />
            <TextInput
              className="flex-1 ml-2 font-poppins text-xs text-slate-900"
              placeholder="Search role, company, skill..."
              placeholderTextColor="#94a3b8"
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>

          <TouchableOpacity
            activeOpacity={0.75}
            className="flex-row items-center bg-white border border-slate-200 rounded-xl px-3 h-10"
            onPress={() => {
              initDraftFilters();
              router.push('/jobs-filters' as any);
            }}
          >
            <MaterialCommunityIcons name="tune-variant" size={16} color="#0f172a" />
            <Text className="font-poppins-semibold text-xs text-slate-800 ml-1.5">
              Filter
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Category Pills ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="mb-4"
        >
          {categories.map((cat) => {
            const isActive = cat === activeCategory;
            return (
              <TouchableOpacity
                key={cat}
                activeOpacity={0.75}
                className={`mr-2 px-3.5 py-1.5 rounded-full border ${
                  isActive
                    ? 'bg-[#6d28d9] border-[#6d28d9]'
                    : 'bg-white border-slate-200'
                }`}
                onPress={() => setActiveCategory(cat)}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    isActive ? 'text-white' : 'text-slate-600'
                  }`}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ── Featured Campus Special Card ── */}
        {showFeatured ? (
          <TouchableOpacity
            activeOpacity={0.9}
            className="bg-white rounded-2xl border border-purple-200 shadow-sm p-4 mb-5"
            onPress={() => router.push('/drive-overview' as any)}
          >
            <View className="flex-row items-start justify-between mb-2">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 items-center justify-center mr-3">
                  <Text className="font-poppins-bold text-base text-amber-600">
                    {featured.initial}
                  </Text>
                </View>

                <View className="flex-1">
                  <View className="flex-row flex-wrap items-center mb-1">
                    <View className="bg-purple-50 rounded-md px-2 py-0.5 mr-1.5">
                      <Text className="font-poppins-bold text-[9px] tracking-wider text-brand uppercase">
                        {featured.badgeLeft}
                      </Text>
                    </View>
                    <View className="bg-rose-50 rounded-md px-2 py-0.5">
                      <Text className="font-poppins-semibold text-[9px] text-rose-600">
                        {featured.badgeRight}
                      </Text>
                    </View>
                  </View>

                  <Text className="font-poppins-bold text-sm text-slate-900">
                    {featured.title}
                  </Text>
                  <Text className="font-poppins text-[11px] text-slate-500">
                    {featured.subtitle}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.7}
                className="p-1"
                onPress={toggleFeaturedSaved}
              >
                <MaterialCommunityIcons
                  name={featured.isSaved ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={featured.isSaved ? '#6d28d9' : '#94a3b8'}
                />
              </TouchableOpacity>
            </View>

            {/* Match & Eligibility Row */}
            <View className="flex-row flex-wrap items-center bg-[#f8f9fe] rounded-xl px-3 py-2 mb-3">
              <View className="bg-purple-100 rounded-md px-2 py-0.5 mr-2">
                <Text className="font-poppins-bold text-[10px] text-brand">
                  {featured.matchLabel}
                </Text>
              </View>
              <Text className="font-poppins text-[11px] text-slate-600 mr-2">
                {featured.eligibleText}
              </Text>
              <Text className="font-poppins-semibold text-[11px] text-amber-600">
                {featured.gapText}
              </Text>
            </View>

            {/* Buttons */}
            <View className="flex-row items-center">
              <TouchableOpacity
                activeOpacity={0.75}
                className="flex-1 bg-white border border-slate-200 rounded-xl py-2.5 items-center mr-2.5"
                onPress={() => router.push('/drive-overview' as any)}
              >
                <Text className="font-poppins-bold text-xs text-slate-800">
                  {featured.secondaryCtaLabel}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                className="flex-1 bg-[#6d28d9] rounded-xl py-2.5 items-center"
                onPress={() => router.push('/drive-apply' as any)}
              >
                <Text className="font-poppins-bold text-xs text-white">
                  {featured.primaryCtaLabel}
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* ── Curated For You ── */}
        <View className="flex-row items-center justify-between mb-3">
          <Text className="font-poppins-bold text-sm text-slate-900">
            Curated For You
          </Text>
          <Text className="font-poppins-semibold text-[11px] text-brand">
            Sorted by {sortLabel}
          </Text>
        </View>

        {filteredCurated.map((item) => (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.8}
            className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3"
            onPress={() => router.push('/drive-overview' as any)}
          >
            <View className="flex-row items-start justify-between mb-2.5">
              <View className="flex-row items-center flex-1 mr-2">
                <View
                  className={`w-10 h-10 rounded-xl items-center justify-center mr-3 ${item.avatarBg}`}
                >
                  <Text className={`font-poppins-bold text-xs ${item.avatarText}`}>
                    {item.initial}
                  </Text>
                </View>

                <View className="flex-1">
                  <Text
                    className="font-poppins-bold text-sm text-slate-900"
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                  <Text className="font-poppins text-[11px] text-slate-500 mt-0.5">
                    {item.subtitle}
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                activeOpacity={0.7}
                className="p-1"
                onPress={() => toggleCuratedSaved(item.id)}
              >
                <MaterialCommunityIcons
                  name={item.isSaved ? 'bookmark' : 'bookmark-outline'}
                  size={20}
                  color={item.isSaved ? '#6d28d9' : '#94a3b8'}
                />
              </TouchableOpacity>
            </View>

            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="bg-emerald-50 rounded-md px-2 py-0.5 mr-2">
                  <Text className="font-poppins-bold text-[10px] text-emerald-700">
                    {item.matchLabel}
                  </Text>
                </View>
                <Text
                  className="font-poppins text-[11px] text-slate-500 flex-1"
                  numberOfLines={1}
                >
                  {item.skillsText}
                </Text>
              </View>

              <Text className="font-poppins-bold text-xs text-brand">View ›</Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
