import { Text, View } from 'react-native';

interface SkillProgressBarProps {
  score: number;
  requiredScore: number;
}

export default function SkillProgressBar({ score, requiredScore }: SkillProgressBarProps) {
  const clampedScore = Math.min(score, 100);
  const clampedReq = Math.min(requiredScore, 100);
  const isBelow = score < requiredScore;

  return (
    <View className="h-2 w-full rounded-full bg-slate-100 overflow-hidden relative">
      {/* Requirement marker (background layer) */}
      <View
        className="absolute top-0 bottom-0 left-0 rounded-full bg-slate-200"
        style={{ width: `${clampedReq}%` }}
      />
      {/* Score fill (foreground layer) */}
      <View
        className={`absolute top-0 bottom-0 left-0 rounded-full ${
          isBelow ? 'bg-red-500' : 'bg-brand'
        }`}
        style={{ width: `${clampedScore}%` }}
      />
    </View>
  );
}
