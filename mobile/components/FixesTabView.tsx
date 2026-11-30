import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import type { FixItem } from '../types/resumeStudio';

interface FixesTabViewProps {
  fixes: FixItem[];
  headerSubtext: string;
  onPrimaryAction: (fix: FixItem) => void;
  onDismiss: (fixId: string) => void;
}

export default function FixesTabView({
  fixes,
  headerSubtext,
  onPrimaryAction,
  onDismiss,
}: FixesTabViewProps) {
  return (
    <ScrollView
      className="flex-1 px-4"
      contentContainerStyle={{ paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Header Row */}
      <View className="flex-row items-center justify-between mb-3">
        <Text className="font-poppins-bold text-xs text-slate-900">
          {fixes.length} fixes · sorted by points
        </Text>
        <Text className="font-poppins text-[11px] text-slate-400 flex-shrink ml-2 text-right">
          {headerSubtext}
        </Text>
      </View>

      {fixes.map((fix) => {
        const isHigh = fix.priority === 'high';
        const accentColor = isHigh ? 'bg-amber-500' : 'bg-brand';
        const priorityTextColor = isHigh ? 'text-amber-700' : 'text-brand';

        return (
          <View
            key={fix.id}
            className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3.5 relative overflow-hidden"
          >
            {/* Left Priority Accent */}
            <View className={`absolute left-0 top-0 bottom-0 w-1 ${accentColor}`} />

            {/* Priority + +N ATS Row */}
            <View className="flex-row items-center justify-between mb-1.5 pl-1">
              <Text
                className={`font-poppins-bold text-[10px] tracking-wider uppercase ${priorityTextColor}`}
              >
                {fix.priorityLabel}
              </Text>
              <View className="bg-emerald-50 rounded-full px-2.5 py-0.5">
                <Text className="font-poppins-bold text-[10px] text-emerald-700">
                  {fix.atsBadge}
                </Text>
              </View>
            </View>

            {/* Title */}
            <Text className="font-poppins-bold text-sm text-slate-900 leading-5 mb-3 pl-1">
              {fix.title}
            </Text>

            {/* Body Box */}
            {fix.variant === 'proposed-bullet' && fix.proposedBulletParts ? (
              <View className="bg-purple-50/70 rounded-xl p-3 mb-3.5 ml-1 border border-purple-100">
                {fix.proposedBulletLabel ? (
                  <View className="flex-row items-center mb-1.5">
                    <MaterialCommunityIcons name="creation" size={12} color="#6d28d9" />
                    <Text className="font-poppins-semibold text-[11px] text-brand ml-1">
                      {fix.proposedBulletLabel}
                    </Text>
                  </View>
                ) : null}

                <Text className="font-poppins text-xs text-slate-800 leading-5 mb-2">
                  {fix.proposedBulletParts.map((part, idx) =>
                    part.isPlaceholder ? (
                      <Text key={idx} className="font-poppins-bold text-amber-600">
                        {part.text}
                      </Text>
                    ) : (
                      <Text key={idx}>{part.text}</Text>
                    ),
                  )}
                </Text>

                {fix.helperNote ? (
                  <Text className="font-poppins text-[11px] text-slate-500 leading-4">
                    {fix.helperNote}
                  </Text>
                ) : null}
              </View>
            ) : fix.helperNote ? (
              <View
                className={`rounded-xl p-3 mb-3.5 ml-1 border ${
                  fix.variant === 'verification-note'
                    ? 'bg-amber-50/60 border-amber-100'
                    : 'bg-purple-50/60 border-purple-100'
                }`}
              >
                <Text className="font-poppins text-xs text-slate-600 leading-4">
                  {fix.helperNote}
                </Text>
              </View>
            ) : null}

            {/* Action Buttons */}
            <View className="flex-row items-center pl-1">
              <TouchableOpacity
                activeOpacity={0.85}
                className="flex-1 bg-[#6d28d9] rounded-xl py-2.5 items-center mr-2.5"
                onPress={() => onPrimaryAction(fix)}
              >
                <Text className="font-poppins-bold text-xs text-white">
                  {fix.primaryActionLabel}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                className="bg-white border border-slate-200 rounded-xl px-5 py-2.5 items-center"
                onPress={() => onDismiss(fix.id)}
              >
                <Text className="font-poppins-semibold text-xs text-slate-700">
                  {fix.secondaryActionLabel}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
