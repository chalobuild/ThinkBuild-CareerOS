import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, TouchableOpacity, View } from 'react-native';
import type { VerifiedSkill } from '../types/skillMatrix';
import SkillProgressBar from './SkillProgressBar';

interface VerifiedSkillCardProps {
  skill: VerifiedSkill;
  onPress?: () => void;
}

const levelStyles: Record<string, string> = {
  Advanced: 'bg-purple-100 text-brand',
  Intermediate: 'bg-amber-100 text-amber-700',
  Beginner: 'bg-slate-100 text-slate-600',
};

export default function VerifiedSkillCard({ skill, onPress }: VerifiedSkillCardProps) {
  const meetsReq = skill.score >= skill.requiredScore;
  const badgeStyle = levelStyles[skill.level] ?? levelStyles.Beginner;
  const [badgeBg, badgeText] = badgeStyle.split(' ');

  return (
    <TouchableOpacity
      activeOpacity={0.6}
      className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 mb-3"
      onPress={onPress}
    >
      {/* Top Row: Title + Level Badge + Score + Chevron */}
      <View className="flex-row items-center mb-2.5">
        <Text className="font-poppins-bold text-sm text-slate-900 flex-1 mr-2">
          {skill.title}
        </Text>
        <View className={`rounded-md px-2 py-0.5 mr-2 ${badgeBg}`}>
          <Text className={`font-poppins-semibold text-[10px] ${badgeText}`}>{skill.level}</Text>
        </View>
        <Text className="font-poppins-bold text-base text-slate-900 mr-1">{skill.score}%</Text>
        <MaterialCommunityIcons name="chevron-right" size={18} color="#94a3b8" />
      </View>

      {/* Progress Bar */}
      <SkillProgressBar score={skill.score} requiredScore={skill.requiredScore} />

      {/* Bottom Row: Source + vs req badge */}
      <View className="flex-row items-center justify-between mt-2">
        <Text className="font-poppins text-[11px] text-slate-400">{skill.source}</Text>
        <View
          className={`rounded-full px-2 py-0.5 ${
            meetsReq ? 'bg-emerald-50' : 'bg-purple-50'
          }`}
        >
          <Text
            className={`font-poppins-semibold text-[10px] ${
              meetsReq ? 'text-emerald-600' : 'text-brand'
            }`}
          >
            {skill.vsReqLabel}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}
