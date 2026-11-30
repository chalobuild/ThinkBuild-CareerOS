import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';
import { useRouter } from 'expo-router';
import { useSkillMatrixStore } from '../stores/skillMatrixStore';
import RoleMatchRing from '../components/RoleMatchRing';
import SkillGapCard from '../components/SkillGapCard';
import VerifiedSkillCard from '../components/VerifiedSkillCard';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

export default function SkillsMatrixScreen() {
  const router = useRouter();
  const roles = useSkillMatrixStore((s) => s.roles);
  const selectedRoleId = useSkillMatrixStore((s) => s.selectedRoleId);
  const selectRole = useSkillMatrixStore((s) => s.selectRole);
  const legend = useSkillMatrixStore((s) => s.legend);
  const gaps = useSkillMatrixStore((s) => s.gaps);
  const readySkills = useSkillMatrixStore((s) => s.readySkills);

  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  const handleAction = (title: string, msg: string) => {
    Alert.alert(title, msg);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View className="flex-row items-center justify-between px-4 pt-3 pb-3">
          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center"
            onPress={() => router.back()}
          >
            <MaterialCommunityIcons name="chevron-left" size={22} color="#0f172a" />
          </TouchableOpacity>

          <Text className="font-poppins-bold text-lg text-slate-900">Skills &amp; Matrix</Text>

          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center"
            onPress={() => handleAction('Options', 'More options...')}
          >
            <MaterialCommunityIcons name="dots-horizontal" size={20} color="#0f172a" />
          </TouchableOpacity>
        </View>

        {/* ── Role Selector Pills ── */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 12 }}
        >
          {roles.map((role) => {
            const isActive = role.id === selectedRoleId;
            return (
              <TouchableOpacity
                key={role.id}
                activeOpacity={0.7}
                className={`mr-2 px-4 py-2 rounded-full border ${
                  isActive
                    ? 'bg-brand border-brand'
                    : 'bg-white border-slate-200'
                }`}
                onPress={() => selectRole(role.id)}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    isActive ? 'text-white' : 'text-slate-700'
                  }`}
                >
                  {role.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* ── Role Match Hero Card ── */}
        <View className="px-4 mb-4">
          <LinearGradient
            colors={['#4C1D95', '#6D28D9']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 22, padding: 18 }}
            className="w-full flex-row items-center"
          >
            {/* Circular Progress */}
            <RoleMatchRing percentage={activeRole.matchPercentage} />

            {/* Summary Text */}
            <View className="flex-1 ml-4">
              <Text className="font-poppins-bold text-sm text-white mb-1">
                {activeRole.skillsMet} of {activeRole.skillsTotal} required skills met
              </Text>
              <Text className="font-poppins text-xs text-purple-200 leading-4">
                {activeRole.summaryLine}
              </Text>
            </View>
          </LinearGradient>
        </View>

        {/* ── Legend Row ── */}
        <View className="flex-row items-center justify-center px-4 mb-5">
          {legend.map((item, index) => (
            <View key={item.label} className="flex-row items-center mx-2">
              <View
                className="w-3 h-3 rounded-sm mr-1.5"
                style={{ backgroundColor: item.color }}
              />
              <Text className="font-poppins text-[10px] text-slate-500">{item.label}</Text>
            </View>
          ))}
        </View>

        {/* ── Close These Gaps ── */}
        <View className="px-4 mb-2">
          <View className="flex-row items-center mb-3">
            <Text className="font-poppins-bold text-sm text-slate-900">Close these gaps</Text>
            <View className="ml-2 bg-red-50 rounded-full px-2 py-0.5">
              <Text className="font-poppins-bold text-[10px] text-red-500">{gaps.length}</Text>
            </View>
          </View>

          {gaps.map((gap) => (
            <SkillGapCard
              key={gap.id}
              skill={gap}
              onAction={() =>
                handleAction('Assessment', `Starting ${gap.title} assessment...`)
              }
            />
          ))}
        </View>

        {/* ── Ready For This Role ── */}
        <View className="px-4">
          <View className="flex-row items-center mb-3">
            <Text className="font-poppins-bold text-sm text-slate-900">Ready for this role</Text>
            <View className="ml-2 bg-emerald-50 rounded-full px-2 py-0.5">
              <Text className="font-poppins-bold text-[10px] text-emerald-600">
                {readySkills.length}
              </Text>
            </View>
          </View>

          {readySkills.map((skill) => (
            <VerifiedSkillCard
              key={skill.id}
              skill={skill}
              onPress={() => handleAction(skill.title, `Viewing ${skill.title} details...`)}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
