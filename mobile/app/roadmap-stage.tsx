import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRoadmapStore } from '../stores/roadmapStore';

export default function RoadmapStageScreen() {
  const router = useRouter();
  const activeStage = useRoadmapStore((s) => s.activeStage);
  const toggleTopic = useRoadmapStore((s) => s.toggleTopic);

  const verifiedCount = activeStage.topics.filter((t) => t.verified).length;
  const totalTopics = activeStage.topics.length;
  const stagePct = Math.round((verifiedCount / totalTopics) * 100);

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      {/* ── Header ── */}
      <View className="flex-row items-center justify-between px-4 pt-2 pb-3 border-b border-slate-100 bg-white">
        <TouchableOpacity
          activeOpacity={0.7}
          className="flex-row items-center"
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color="#0f172a" />
          <Text className="font-poppins-semibold text-sm text-slate-800 ml-1.5">
            Roadmap
          </Text>
        </TouchableOpacity>

        <View className="bg-purple-50 rounded-full px-3 py-1">
          <Text className="font-poppins-bold text-xs text-brand">
            {activeStage.stageOfTotalLabel}
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 18, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Title & Progress */}
        <Text className="font-poppins-bold text-2xl text-slate-900 mb-2">
          {activeStage.title}
        </Text>

        <View className="flex-row items-center justify-between mb-2">
          <Text className="font-poppins text-xs text-slate-500">
            {verifiedCount} of {totalTopics} topics verified
          </Text>
          <Text className="font-poppins-bold text-xs text-brand">{stagePct}%</Text>
        </View>

        <View className="h-2 w-full bg-slate-200/70 rounded-full overflow-hidden mb-4">
          <View
            className="h-full bg-brand rounded-full"
            style={{ width: `${stagePct}%` }}
          />
        </View>

        {/* Why This Matters Callout */}
        <View className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5 mb-5 flex-row items-start">
          <MaterialCommunityIcons
            name="creation"
            size={15}
            color="#6d28d9"
            style={{ marginTop: 2 }}
          />
          <Text className="font-poppins text-xs text-slate-700 leading-5 ml-2 flex-1">
            <Text className="font-poppins-bold text-brand">Why this matters: </Text>
            {activeStage.whyMattersText.replace(/^Why this matters:\s*/i, '')}
          </Text>
        </View>

        {/* Topic Checklist */}
        <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-3">
          {activeStage.checklistHeading}
        </Text>

        {activeStage.topics.map((topic) => (
          <TouchableOpacity
            key={topic.id}
            activeOpacity={0.75}
            className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-3 flex-row items-start"
            onPress={() => toggleTopic(topic.id)}
          >
            <View
              className={`w-6 h-6 rounded-full items-center justify-center mr-3 mt-0.5 ${
                topic.verified
                  ? 'bg-emerald-500'
                  : 'border border-slate-300 bg-white'
              }`}
            >
              {topic.verified ? (
                <MaterialCommunityIcons name="check" size={14} color="#ffffff" />
              ) : null}
            </View>

            <View className="flex-1">
              <Text
                className={`font-poppins-medium text-xs leading-5 ${
                  topic.verified
                    ? 'text-slate-400 line-through'
                    : 'text-slate-900'
                }`}
              >
                {topic.title}
              </Text>

              {!topic.verified && topic.pendingLabel ? (
                <View className="bg-purple-50 self-start rounded-md px-2 py-0.5 mt-1.5">
                  <Text className="font-poppins-semibold text-[10px] text-brand">
                    {topic.pendingLabel}
                  </Text>
                </View>
              ) : null}
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Bottom Sticky CTA */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4">
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-2xl py-3.5 flex-row items-center justify-center shadow-sm"
          onPress={() =>
            Alert.alert('Skill Check', `Starting ${activeStage.checkButtonLabel}...`)
          }
        >
          <MaterialCommunityIcons name="clipboard-check-outline" size={18} color="#ffffff" />
          <Text className="font-poppins-bold text-xs text-white ml-2">
            {activeStage.checkButtonLabel}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
