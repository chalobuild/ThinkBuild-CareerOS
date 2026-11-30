import { ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useOpportunitiesStore } from '../stores/opportunitiesStore';

export default function JobsFiltersScreen() {
  const router = useRouter();

  const sortOptions = useOpportunitiesStore((s) => s.sortOptions);
  const draftSort = useOpportunitiesStore((s) => s.draftSort);
  const setDraftSort = useOpportunitiesStore((s) => s.setDraftSort);
  const draftOnlyEligible = useOpportunitiesStore((s) => s.draftOnlyEligible);
  const toggleDraftEligible = useOpportunitiesStore((s) => s.toggleDraftEligible);
  const resetDraftFilters = useOpportunitiesStore((s) => s.resetDraftFilters);
  const applyFilters = useOpportunitiesStore((s) => s.applyFilters);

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
            Back
          </Text>
        </TouchableOpacity>

        <Text className="font-poppins-bold text-sm text-slate-900">
          Filters &amp; Sort
        </Text>

        <TouchableOpacity activeOpacity={0.7} onPress={resetDraftFilters}>
          <Text className="font-poppins-semibold text-xs text-brand">Reset</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-3">
          SORT BY
        </Text>

        {sortOptions.map((option) => {
          const isSelected = option.id === draftSort;
          return (
            <TouchableOpacity
              key={option.id}
              activeOpacity={0.75}
              className={`bg-white rounded-2xl p-4 mb-2.5 flex-row items-center justify-between border ${
                isSelected ? 'border-[#6d28d9] shadow-sm' : 'border-slate-200'
              }`}
              onPress={() => setDraftSort(option.id)}
            >
              <Text
                className={`font-poppins-semibold text-xs ${
                  isSelected ? 'text-brand' : 'text-slate-700'
                }`}
              >
                {option.label}
              </Text>
              {isSelected ? (
                <MaterialCommunityIcons name="check" size={18} color="#6d28d9" />
              ) : null}
            </TouchableOpacity>
          );
        })}

        {/* Only Eligible Drives Toggle */}
        <View className="bg-white rounded-2xl border border-slate-200 p-4 mt-2 flex-row items-center justify-between">
          <View className="flex-1 mr-3">
            <Text className="font-poppins-bold text-xs text-slate-900">
              Only Eligible Drives
            </Text>
            <Text className="font-poppins text-[11px] text-slate-400 mt-0.5">
              Matches your 2025 CS/IT batch &amp; CGPA
            </Text>
          </View>

          <Switch
            value={draftOnlyEligible}
            onValueChange={toggleDraftEligible}
            trackColor={{ false: '#e2e8f0', true: '#6d28d9' }}
            thumbColor="#ffffff"
          />
        </View>
      </ScrollView>

      {/* Bottom Sticky CTA */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4">
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-2xl py-3.5 items-center shadow-sm"
          onPress={() => {
            applyFilters();
            router.back();
          }}
        >
          <Text className="font-poppins-bold text-xs text-white">
            Apply &amp; View Matches
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
