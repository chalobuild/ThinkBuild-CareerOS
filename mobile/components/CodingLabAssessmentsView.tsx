import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, TouchableOpacity, View } from 'react-native';
import type {
  AssessmentBanner,
  SkillTestItem,
  UpcomingAssessment,
} from '../types/codingLab';

interface CodingLabAssessmentsViewProps {
  banners: AssessmentBanner[];
  upcoming: UpcomingAssessment;
  skillTestsHeading: string;
  skillTestsSubheading: string;
  skillTests: SkillTestItem[];
  onGetLink: (title: string, schedule: string) => void;
}

export default function CodingLabAssessmentsView({
  banners,
  upcoming,
  skillTestsHeading,
  skillTestsSubheading,
  skillTests,
  onGetLink,
}: CodingLabAssessmentsViewProps) {
  return (
    <View>
      {/* Info Banners */}
      {banners.map((banner) => {
        const isPurple = banner.tone === 'purple';
        return (
          <View
            key={banner.id}
            className={`rounded-2xl p-3.5 mb-3 flex-row items-start border ${
              isPurple
                ? 'bg-purple-50/70 border-purple-100'
                : 'bg-amber-50/70 border-amber-200/70'
            }`}
          >
            <MaterialCommunityIcons
              name={isPurple ? 'shield-check-outline' : 'laptop'}
              size={16}
              color={isPurple ? '#6d28d9' : '#b45309'}
              style={{ marginTop: 2 }}
            />
            <Text
              className={`font-poppins text-xs leading-4 ml-2.5 flex-1 ${
                isPurple ? 'text-slate-700' : 'text-amber-900'
              }`}
            >
              {banner.text}
            </Text>
          </View>
        );
      })}

      {/* ── Upcoming ── */}
      <Text className="font-poppins-bold text-sm text-slate-900 mt-2 mb-3">
        Upcoming
      </Text>

      <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-5">
        <View className="flex-row items-start justify-between mb-1.5">
          <Text className="font-poppins-bold text-sm text-slate-900 flex-1 mr-2 leading-5">
            {upcoming.title}
          </Text>
          <View className="bg-purple-50 rounded-full px-2.5 py-0.5">
            <Text className="font-poppins-semibold text-[10px] text-brand">
              {upcoming.badgeLabel}
            </Text>
          </View>
        </View>

        <Text className="font-poppins text-[11px] text-slate-400 mb-2">
          {upcoming.metaLine}
        </Text>

        <Text className="font-poppins text-xs text-slate-600 leading-4 mb-3.5">
          {upcoming.description}
        </Text>

        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-xl py-3 items-center"
          onPress={() => onGetLink('Amazon SDE-1 mock', 'Tomorrow 9:30 AM · 70 min')}
        >
          <Text className="font-poppins-bold text-xs text-white">
            {upcoming.actionLabel}
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Skill tests ── */}
      <View className="flex-row items-center justify-between mb-3">
        <Text className="font-poppins-bold text-sm text-slate-900">
          {skillTestsHeading}
        </Text>
        <Text className="font-poppins text-[11px] text-slate-400">
          {skillTestsSubheading}
        </Text>
      </View>

      {skillTests.map((test) => {
        const isPrimary = test.actionVariant === 'primary';
        return (
          <View
            key={test.id}
            className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3"
          >
            <View className="flex-row items-center justify-between mb-1">
              <Text className="font-poppins-bold text-sm text-slate-900 flex-1 mr-2">
                {test.title}
              </Text>
              <View className="bg-amber-50 rounded-full px-2.5 py-0.5">
                <Text className="font-poppins-semibold text-[10px] text-amber-700">
                  {test.statusBadge}
                </Text>
              </View>
            </View>

            <Text className="font-poppins text-[11px] text-slate-400 mb-2">
              {test.metaLine}
            </Text>

            <Text className="font-poppins text-xs text-slate-600 leading-4 mb-3.5">
              {test.description}
            </Text>

            <TouchableOpacity
              activeOpacity={0.8}
              className={`rounded-xl py-2.5 items-center ${
                isPrimary
                  ? 'bg-[#6d28d9]'
                  : 'bg-white border border-slate-300'
              }`}
              onPress={() => onGetLink(test.title, test.metaLine)}
            >
              <Text
                className={`font-poppins-bold text-xs ${
                  isPrimary ? 'text-white' : 'text-slate-800'
                }`}
              >
                {test.actionLabel}
              </Text>
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );
}
