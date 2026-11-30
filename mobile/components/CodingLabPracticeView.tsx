import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import type {
  BrowseProblem,
  ProblemDifficulty,
  RecommendedProblem,
} from '../types/codingLab';

interface CodingLabPracticeViewProps {
  recommendedHeading: string;
  recommendedBadge: string;
  recommendedProblems: RecommendedProblem[];
  browseTotalCount: number;
  browseSolvedCount: number;
  browseSearchQuery: string;
  browseProblems: BrowseProblem[];
  onSearchChange: (query: string) => void;
  onProblemPress: (title: string) => void;
  onFilterPress: () => void;
}

const difficultyStyles: Record<ProblemDifficulty, { bg: string; text: string }> = {
  Easy: { bg: 'bg-emerald-50', text: 'text-emerald-700' },
  Medium: { bg: 'bg-amber-50', text: 'text-amber-700' },
  Hard: { bg: 'bg-red-50', text: 'text-red-600' },
};

export default function CodingLabPracticeView({
  recommendedHeading,
  recommendedBadge,
  recommendedProblems,
  browseTotalCount,
  browseSolvedCount,
  browseSearchQuery,
  browseProblems,
  onSearchChange,
  onProblemPress,
  onFilterPress,
}: CodingLabPracticeViewProps) {
  const filteredBrowse = browseProblems.filter((p) => {
    const q = browseSearchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.title.toLowerCase().includes(q) || p.metaText.toLowerCase().includes(q)
    );
  });

  return (
    <View>
      {/* ── Recommended for you ── */}
      <View className="flex-row items-center justify-between mb-3">
        <Text className="font-poppins-bold text-sm text-slate-900">
          {recommendedHeading}
        </Text>
        <View className="bg-purple-50 rounded-full px-2.5 py-0.5">
          <Text className="font-poppins-semibold text-[10px] text-brand">
            {recommendedBadge}
          </Text>
        </View>
      </View>

      {recommendedProblems.map((prob) => {
        const diff = difficultyStyles[prob.difficulty] ?? difficultyStyles.Medium;
        const isPrimary = prob.actionVariant === 'primary';

        return (
          <View
            key={prob.id}
            className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3"
          >
            <Text className="font-poppins-bold text-sm text-slate-900 mb-2">
              {prob.title}
            </Text>

            {/* Meta Pills */}
            <View className="flex-row flex-wrap items-center mb-3">
              <View className={`rounded-md px-2 py-0.5 mr-2 mb-1 ${diff.bg}`}>
                <Text className={`font-poppins-semibold text-[10px] ${diff.text}`}>
                  {prob.difficulty}
                </Text>
              </View>
              <Text className="font-poppins text-[11px] text-slate-500 mr-2 mb-1">
                {prob.topic}
              </Text>
              <View className="bg-purple-50 rounded-md px-2 py-0.5 mb-1">
                <Text className="font-poppins-semibold text-[10px] text-brand">
                  {prob.companyTag}
                </Text>
              </View>
            </View>

            {/* Status + CTA */}
            <View className="flex-row items-center justify-between">
              <Text className="font-poppins text-xs text-slate-400">
                {prob.statusText}
              </Text>
              <TouchableOpacity
                activeOpacity={0.8}
                className={`rounded-xl px-5 py-2 ${
                  isPrimary
                    ? 'bg-[#6d28d9]'
                    : 'bg-white border border-slate-300'
                }`}
                onPress={() => onProblemPress(prob.title)}
              >
                <Text
                  className={`font-poppins-bold text-xs ${
                    isPrimary ? 'text-white' : 'text-slate-800'
                  }`}
                >
                  {prob.actionLabel}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}

      {/* ── Browse all ── */}
      <View className="flex-row items-center justify-between mt-3 mb-3">
        <Text className="font-poppins-bold text-sm text-slate-900">
          Browse all ({browseTotalCount})
        </Text>
        <Text className="font-poppins text-xs text-slate-400">
          {browseSolvedCount} solved
        </Text>
      </View>

      {/* Search + Filter */}
      <View className="flex-row items-center mb-3">
        <View className="flex-1 flex-row items-center bg-white border border-slate-200 rounded-xl px-3 h-10 mr-2">
          <MaterialCommunityIcons name="magnify" size={18} color="#94a3b8" />
          <TextInput
            className="flex-1 ml-2 font-poppins text-xs text-slate-900"
            placeholder="Search problem, topic or company"
            placeholderTextColor="#94a3b8"
            value={browseSearchQuery}
            onChangeText={onSearchChange}
          />
        </View>
        <TouchableOpacity
          activeOpacity={0.7}
          className="w-10 h-10 rounded-xl bg-white border border-slate-200 items-center justify-center"
          onPress={onFilterPress}
        >
          <MaterialCommunityIcons name="filter-variant" size={18} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {/* Problem Rows */}
      <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm overflow-hidden">
        {filteredBrowse.map((item, idx) => (
          <TouchableOpacity
            key={item.id}
            activeOpacity={0.7}
            className={`flex-row items-center px-4 py-3.5 ${
              idx < filteredBrowse.length - 1 ? 'border-b border-slate-100' : ''
            }`}
            onPress={() => onProblemPress(item.title)}
          >
            <View
              className={`w-5 h-5 rounded-full items-center justify-center mr-3 ${
                item.solved
                  ? 'bg-emerald-50 border border-emerald-200'
                  : 'border border-slate-300'
              }`}
            >
              {item.solved ? (
                <MaterialCommunityIcons name="check" size={12} color="#059669" />
              ) : null}
            </View>
            <View className="flex-1 mr-2">
              <Text className="font-poppins-bold text-xs text-slate-900">
                {item.title}
              </Text>
              <Text className="font-poppins text-[11px] text-slate-500 mt-0.5">
                {item.metaText}
              </Text>
            </View>
            <Text className="font-poppins-bold text-xs text-brand">
              {item.actionLabel}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
