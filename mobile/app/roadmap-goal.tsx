import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRoadmapStore } from '../stores/roadmapStore';

export default function RoadmapGoalScreen() {
  const router = useRouter();

  const roles = useRoadmapStore((s) => s.roles);
  const draftRoleId = useRoadmapStore((s) => s.draftRoleId);
  const setDraftRole = useRoadmapStore((s) => s.setDraftRole);

  const benchmarks = useRoadmapStore((s) => s.benchmarks);
  const draftBenchmarkId = useRoadmapStore((s) => s.draftBenchmarkId);
  const setDraftBenchmark = useRoadmapStore((s) => s.setDraftBenchmark);
  const applyGoalChanges = useRoadmapStore((s) => s.applyGoalChanges);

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
            Back
          </Text>
        </TouchableOpacity>

        <Text className="font-poppins-bold text-sm text-slate-900">
          Goal &amp; Benchmark
        </Text>

        <View className="w-12" />
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Target Role ── */}
        <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-3">
          TARGET ROLE
        </Text>

        <View className="flex-row flex-wrap justify-between mb-6">
          {roles.map((role) => {
            const isSelected = role.id === draftRoleId;
            return (
              <TouchableOpacity
                key={role.id}
                activeOpacity={0.75}
                className={`w-[48.5%] rounded-2xl py-3.5 px-3 mb-2.5 border ${
                  isSelected
                    ? 'bg-[#6d28d9] border-[#6d28d9]'
                    : 'bg-white border-slate-200'
                }`}
                onPress={() => setDraftRole(role.id)}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    isSelected ? 'text-white' : 'text-slate-700'
                  }`}
                >
                  {role.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Company Benchmark ── */}
        <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-3">
          COMPANY BENCHMARK
        </Text>

        {benchmarks.map((bm) => {
          const isSelected = bm.id === draftBenchmarkId;
          return (
            <TouchableOpacity
              key={bm.id}
              activeOpacity={0.75}
              className={`bg-white rounded-2xl p-4 mb-3 border ${
                isSelected
                  ? 'border-[#6d28d9] border-2 shadow-sm'
                  : 'border-slate-200'
              }`}
              onPress={() => setDraftBenchmark(bm.id)}
            >
              <View className="flex-row items-center justify-between mb-1.5">
                <Text className="font-poppins-bold text-sm text-slate-900 flex-1 mr-2">
                  {bm.title}
                </Text>
                <View
                  className={`rounded-md px-2 py-0.5 ${
                    isSelected ? 'bg-[#6d28d9]' : 'bg-slate-100'
                  }`}
                >
                  <Text
                    className={`font-poppins-semibold text-[10px] ${
                      isSelected ? 'text-white' : 'text-slate-600'
                    }`}
                  >
                    {bm.drivesBadge}
                  </Text>
                </View>
              </View>

              <Text className="font-poppins text-xs text-slate-500 leading-4">
                {bm.description}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Bottom Sticky CTA */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4">
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#0f172a] rounded-2xl py-3.5 items-center shadow-sm"
          onPress={() => {
            applyGoalChanges();
            router.back();
          }}
        >
          <Text className="font-poppins-bold text-xs text-white">
            Apply to Roadmap
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
