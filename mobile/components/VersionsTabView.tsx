import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import type { DriveBadgeTone, DriveVersionItem } from '../types/resumeStudio';

interface VersionsTabViewProps {
  versions: DriveVersionItem[];
  onCreateNew: () => void;
  onAction: (version: DriveVersionItem, actionLabel: string) => void;
}

const badgeToneStyles: Record<DriveBadgeTone, { bg: string; text: string }> = {
  amber: { bg: 'bg-amber-50', text: 'text-amber-700' },
  purple: { bg: 'bg-purple-50', text: 'text-brand' },
  slate: { bg: 'bg-slate-100', text: 'text-slate-600' },
};

export default function VersionsTabView({
  versions,
  onCreateNew,
  onAction,
}: VersionsTabViewProps) {
  return (
    <ScrollView
      className="flex-1 px-4"
      contentContainerStyle={{ paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Row */}
      <View className="flex-row items-center justify-between mb-3.5">
        <Text className="font-poppins-bold text-sm text-slate-900">
          Versions by upcoming drive
        </Text>
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-xl px-3.5 py-2"
          onPress={onCreateNew}
        >
          <Text className="font-poppins-bold text-xs text-white">+ New</Text>
        </TouchableOpacity>
      </View>

      {versions.map((item) => {
        const tone = badgeToneStyles[item.statusTone] ?? badgeToneStyles.slate;

        return (
          <View
            key={item.id}
            className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3"
          >
            {/* Main Row */}
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center flex-1 mr-3">
                <View className="w-10 h-10 rounded-xl bg-purple-50 items-center justify-center mr-3">
                  <Text className="font-poppins-bold text-base text-brand">
                    {item.initial}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="font-poppins-bold text-sm text-slate-900">
                    {item.title}
                  </Text>
                  <Text className="font-poppins text-xs text-slate-400">
                    {item.updatedLabel}
                  </Text>
                </View>
              </View>

              <View className="items-end">
                <Text className="font-poppins-bold text-lg text-brand leading-5">
                  {item.atsScore}
                </Text>
                <Text className="font-poppins-semibold text-[9px] text-slate-400 uppercase">
                  ATS
                </Text>
              </View>
            </View>

            {/* Footer Row: Status Pill + Actions */}
            <View className="flex-row items-center justify-between">
              <View className={`rounded-full px-2.5 py-1 ${tone.bg}`}>
                <Text className={`font-poppins-semibold text-[11px] ${tone.text}`}>
                  {item.statusBadge}
                </Text>
              </View>

              <View className="flex-row items-center">
                {item.actions.map((actionLabel, idx) => (
                  <TouchableOpacity
                    key={actionLabel}
                    activeOpacity={0.7}
                    className={idx > 0 ? 'ml-3.5' : ''}
                    onPress={() => onAction(item, actionLabel)}
                  >
                    <Text className="font-poppins-semibold text-xs text-slate-700">
                      {actionLabel}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
