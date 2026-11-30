import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Switch, Text, TouchableOpacity, View } from 'react-native';
import type {
  DifficultyStat,
  StreakInfo,
  TopicStrengthItem,
  WeakestTopicCallout,
} from '../types/codingLab';

interface CodingLabProgressViewProps {
  totalSolved: number;
  totalProblems: number;
  difficultyStats: DifficultyStat[];
  topicStrengthHeading: string;
  topicStrengthPeriod: string;
  topicStrengths: TopicStrengthItem[];
  weakestTopic: WeakestTopicCallout;
  streak: StreakInfo;
  onPracticeWeakest: () => void;
  onToggleBatchRank: () => void;
}

const toneStyles: Record<
  TopicStrengthItem['tone'],
  { bg: string; text: string; bar: string }
> = {
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', bar: '#6d28d9' },
  purple: { bg: 'bg-purple-50', text: 'text-brand', bar: '#6d28d9' },
  amber: { bg: 'bg-amber-50', text: 'text-amber-700', bar: '#d97706' },
};

export default function CodingLabProgressView({
  totalSolved,
  totalProblems,
  difficultyStats,
  topicStrengthHeading,
  topicStrengthPeriod,
  topicStrengths,
  weakestTopic,
  streak,
  onPracticeWeakest,
  onToggleBatchRank,
}: CodingLabProgressViewProps) {
  return (
    <View>
      {/* ── Solved Summary Card ── */}
      <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4">
        <Text className="font-poppins-bold text-2xl text-slate-900 mb-3">
          {totalSolved}{' '}
          <Text className="font-poppins text-xs text-slate-500">
            of {totalProblems} problems solved
          </Text>
        </Text>

        {difficultyStats.map((stat, idx) => {
          const pct = Math.min((stat.solved / stat.total) * 100, 100);
          return (
            <View
              key={stat.label}
              className={`flex-row items-center ${
                idx < difficultyStats.length - 1 ? 'mb-2.5' : ''
              }`}
            >
              <Text className="font-poppins-medium text-xs text-slate-600 w-16">
                {stat.label}
              </Text>
              <View className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden mx-2">
                <View
                  className="h-full rounded-full"
                  style={{ width: `${pct}%`, backgroundColor: stat.color }}
                />
              </View>
              <Text className="font-poppins text-[11px] text-slate-400 w-14 text-right">
                {stat.solved} / {stat.total}
              </Text>
            </View>
          );
        })}
      </View>

      {/* ── Topic strength ── */}
      <View className="flex-row items-center justify-between mb-3">
        <Text className="font-poppins-bold text-sm text-slate-900">
          {topicStrengthHeading}
        </Text>
        <Text className="font-poppins text-[11px] text-slate-400">
          {topicStrengthPeriod}
        </Text>
      </View>

      <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4">
        {topicStrengths.map((topic, idx) => {
          const style = toneStyles[topic.tone];
          return (
            <View
              key={topic.id}
              className={idx < topicStrengths.length - 1 ? 'mb-3.5' : ''}
            >
              <View className="flex-row items-center justify-between mb-1.5">
                <Text className="font-poppins-semibold text-xs text-slate-900 flex-1 mr-2">
                  {topic.name}
                </Text>
                <Text className="font-poppins-bold text-xs text-slate-900 mr-2">
                  {topic.percentage}%
                </Text>
                <View className={`rounded-full px-2 py-0.5 ${style.bg}`}>
                  <Text className={`font-poppins-semibold text-[10px] ${style.text}`}>
                    {topic.statusLabel}
                  </Text>
                </View>
              </View>
              <View className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <View
                  className="h-full rounded-full"
                  style={{ width: `${topic.percentage}%`, backgroundColor: style.bar }}
                />
              </View>
            </View>
          );
        })}
      </View>

      {/* ── Weakest Topic Callout ── */}
      <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4 relative overflow-hidden">
        <View className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500" />
        <View className="flex-row items-center mb-1.5 pl-1">
          <MaterialCommunityIcons name="creation" size={12} color="#d97706" />
          <Text className="font-poppins-bold text-[10px] tracking-wider text-amber-700 uppercase ml-1">
            {weakestTopic.eyebrow}
          </Text>
        </View>
        <Text className="font-poppins text-xs text-slate-700 leading-4 mb-3 pl-1">
          {weakestTopic.description}
        </Text>
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-xl py-2.5 items-center ml-1"
          onPress={onPracticeWeakest}
        >
          <Text className="font-poppins-bold text-xs text-white">
            {weakestTopic.actionLabel}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Streak Card ── */}
      <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 flex-row items-center justify-between">
        <View className="flex-1 mr-3">
          <Text className="font-poppins-bold text-sm text-slate-900">
            {streak.title}
          </Text>
          <Text className="font-poppins text-[11px] text-slate-500 mt-0.5">
            {streak.subtitle}
          </Text>
        </View>

        <View className="flex-row items-center">
          <Text className="font-poppins text-[11px] text-slate-500 mr-2 w-16 text-right leading-3">
            {streak.toggleLabel}
          </Text>
          <Switch
            value={streak.showBatchRank}
            onValueChange={onToggleBatchRank}
            trackColor={{ false: '#e2e8f0', true: '#c4b5fd' }}
            thumbColor={streak.showBatchRank ? '#6d28d9' : '#ffffff'}
          />
        </View>
      </View>
    </View>
  );
}
