import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, TouchableOpacity, View } from 'react-native';
import type { SkillGap } from '../types/skillMatrix';

interface SkillGapCardProps {
  skill: SkillGap;
  onAction?: () => void;
}

export default function SkillGapCard({ skill, onAction }: SkillGapCardProps) {
  return (
    <View className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 mb-3">
      {/* Title Row */}
      <View className="flex-row items-center justify-between mb-2">
        <Text className="font-poppins-bold text-sm text-slate-900 flex-1">{skill.title}</Text>
        <MaterialCommunityIcons name="chevron-right" size={20} color="#94a3b8" />
      </View>

      {/* Info + Action Row */}
      <View className="flex-row items-center justify-between">
        <Text className="font-poppins text-xs text-slate-400">
          Not assessed · Required {skill.requiredScore}
        </Text>
        <TouchableOpacity
          activeOpacity={0.8}
          className="bg-white border border-brand rounded-xl px-3.5 py-1.5"
          onPress={onAction}
        >
          <Text className="font-poppins-bold text-xs text-brand">{skill.actionLabel}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
