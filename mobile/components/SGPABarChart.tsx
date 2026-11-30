import { Text, View } from 'react-native';
import type { SemesterSGPA } from '../types/academics';

interface SGPABarChartProps {
  semesters: SemesterSGPA[];
}

export default function SGPABarChart({ semesters }: SGPABarChartProps) {
  // Determine scale for bar heights — scores range roughly 6-10
  const minScale = 6;
  const maxScale = 10;
  const maxBarHeight = 100;

  const getBarHeight = (sgpa: number | null): number => {
    if (sgpa === null) return 0;
    const ratio = (sgpa - minScale) / (maxScale - minScale);
    return Math.max(ratio * maxBarHeight, 8);
  };

  return (
    <View className="flex-row items-end justify-between mt-2 mb-3" style={{ height: maxBarHeight + 28 }}>
      {semesters.map((sem) => {
        const isInProgress = sem.status === 'in-progress';
        const barHeight = getBarHeight(sem.sgpa);

        return (
          <View key={sem.label} className="items-center flex-1 mx-0.5">
            {/* Score label above bar */}
            {sem.sgpa !== null && (
              <Text className="font-poppins-semibold text-[10px] text-slate-700 mb-1">
                {sem.sgpa.toFixed(1)}
              </Text>
            )}

            {/* Bar */}
            {isInProgress ? (
              <View
                className="w-7 rounded-t-md border border-dashed border-slate-300 bg-slate-50"
                style={{ height: maxBarHeight * 0.35 }}
              />
            ) : (
              <View
                className="w-7 rounded-t-md bg-brand"
                style={{ height: barHeight }}
              />
            )}

            {/* Semester label below */}
            <Text className="font-poppins text-[10px] text-slate-400 mt-1.5">{sem.label}</Text>
          </View>
        );
      })}
    </View>
  );
}
