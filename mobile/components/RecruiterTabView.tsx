import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import type { RecruiterViewData } from '../types/resumeStudio';

interface RecruiterTabViewProps {
  data: RecruiterViewData;
  onDeveloperViewPress: () => void;
}

export default function RecruiterTabView({
  data,
  onDeveloperViewPress,
}: RecruiterTabViewProps) {
  return (
    <ScrollView
      className="flex-1 px-4"
      contentContainerStyle={{ paddingBottom: 40 }}
      showsVerticalScrollIndicator={false}
    >
      {/* Section Heading */}
      <Text className="font-poppins-bold text-sm text-slate-900 mb-3">
        {data.sectionTitle}
      </Text>

      {/* Candidate Snapshot & Proof Card */}
      <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4">
        <Text className="font-poppins-bold text-lg text-slate-900">
          {data.candidateName}
        </Text>
        <Text className="font-poppins text-xs text-slate-500 mt-0.5 mb-3">
          {data.academicLine}
        </Text>

        {/* Skill Pills */}
        <View className="flex-row flex-wrap mb-4">
          {data.skillTags.map((tag) => (
            <View
              key={tag}
              className="bg-purple-50 rounded-lg px-2.5 py-1 mr-1.5 mb-1.5"
            >
              <Text className="font-poppins-semibold text-[11px] text-brand">{tag}</Text>
            </View>
          ))}
        </View>

        {/* Proof They Notice First */}
        <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-2.5">
          {data.proofHeading}
        </Text>

        {data.proofItems.map((item, idx) => {
          const isPositive = item.status === 'positive';
          return (
            <View
              key={item.id}
              className={`flex-row items-start ${
                idx < data.proofItems.length - 1 ? 'mb-2.5' : ''
              }`}
            >
              <MaterialCommunityIcons
                name={isPositive ? 'check' : 'exclamation'}
                size={15}
                color={isPositive ? '#059669' : '#d97706'}
                style={{ marginTop: 2 }}
              />
              <View className="flex-1 ml-2.5">
                <Text className="font-poppins-semibold text-xs text-slate-900">
                  {item.title}
                </Text>
                {item.subtitle ? (
                  <Text className="font-poppins text-[11px] text-slate-500 mt-0.5">
                    {item.subtitle}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      {/* What ATS Can Read Card */}
      <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4">
        <Text className="font-poppins-bold text-sm text-slate-900 mb-3">
          {data.atsSectionTitle}
        </Text>

        {data.atsItems.map((item, idx) => {
          const isOk = item.status === 'ok';
          return (
            <View
              key={item.id}
              className={`flex-row items-start ${
                idx < data.atsItems.length - 1 ? 'mb-2.5' : ''
              }`}
            >
              <MaterialCommunityIcons
                name={isOk ? 'check' : 'exclamation'}
                size={15}
                color={isOk ? '#059669' : '#d97706'}
                style={{ marginTop: 2 }}
              />
              <View className="flex-1 ml-2.5">
                <Text className="font-poppins-semibold text-xs text-slate-900">
                  {item.title}
                </Text>
                {item.subtitle ? (
                  <Text className="font-poppins text-[11px] text-slate-500 mt-0.5">
                    {item.subtitle}
                  </Text>
                ) : null}
              </View>
            </View>
          );
        })}
      </View>

      {/* Developer View Link */}
      <TouchableOpacity
        activeOpacity={0.7}
        className="self-start px-1 py-1"
        onPress={onDeveloperViewPress}
      >
        <Text className="font-poppins-medium text-xs text-slate-500 underline">
          {data.developerViewLabel}
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
