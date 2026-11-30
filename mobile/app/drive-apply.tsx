import { Alert, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useDriveStore } from '../stores/driveStore';

export default function DriveApplyScreen() {
  const router = useRouter();
  const summary = useDriveStore((s) => s.summary);
  const applyData = useDriveStore((s) => s.applyData);
  const selectResume = useDriveStore((s) => s.selectResume);
  const toggleIncludeGithub = useDriveStore((s) => s.toggleIncludeGithub);

  const selectedResume =
    applyData.resumes.find((r) => r.id === applyData.selectedResumeId) ??
    applyData.resumes[0];

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      {/* ── Header ── */}
      <View className="flex-row items-center justify-between px-4 pt-2 pb-3 bg-white border-b border-slate-100">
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
          Confirm Application
        </Text>

        <View className="w-12" />
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Role Summary Card ── */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-5 flex-row items-center">
          <View className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200 items-center justify-center mr-3">
            <Text className="font-poppins-bold text-base text-amber-600">
              {summary.companyInitial}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="font-poppins-bold text-sm text-slate-900">
              {summary.roleTitle}
            </Text>
            <Text className="font-poppins text-xs text-slate-500">
              {summary.companyName} · {summary.deadlineBadge}
            </Text>
          </View>
        </View>

        {/* ── Select Resume ── */}
        <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-3">
          SELECT RESUME
        </Text>

        {applyData.resumes.map((res) => {
          const isSelected = res.id === applyData.selectedResumeId;
          return (
            <TouchableOpacity
              key={res.id}
              activeOpacity={0.75}
              className={`bg-white rounded-2xl p-4 mb-3 flex-row items-center ${
                isSelected
                  ? 'border-2 border-[#6d28d9] shadow-sm'
                  : 'border border-slate-200'
              }`}
              onPress={() => selectResume(res.id)}
            >
              <View
                className={`w-9 h-9 rounded-xl items-center justify-center mr-3 ${
                  isSelected ? 'bg-purple-50' : 'bg-slate-100'
                }`}
              >
                <MaterialCommunityIcons
                  name="file-document-outline"
                  size={18}
                  color={isSelected ? '#6d28d9' : '#64748b'}
                />
              </View>
              <View className="flex-1">
                <Text className="font-poppins-bold text-xs text-slate-900">
                  {res.fileName}
                </Text>
                <Text className="font-poppins text-[11px] text-slate-400 mt-0.5">
                  {res.subtitle}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}

        {/* ── Include GitHub Profile Toggle ── */}
        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-4 flex-row items-center justify-between">
          <View className="flex-row items-center flex-1 mr-3">
            <View className="w-9 h-9 rounded-xl bg-slate-100 items-center justify-center mr-3">
              <MaterialCommunityIcons name="github" size={20} color="#0f172a" />
            </View>
            <View className="flex-1">
              <Text className="font-poppins-bold text-xs text-slate-900">
                {applyData.githubLabel}
              </Text>
              <Text className="font-poppins text-[11px] text-slate-400">
                {applyData.githubUrl}
              </Text>
            </View>
          </View>

          <Switch
            value={applyData.includeGithub}
            onValueChange={toggleIncludeGithub}
            trackColor={{ false: '#e2e8f0', true: '#6d28d9' }}
            thumbColor="#ffffff"
          />
        </View>

        {/* ── Verifications Card ── */}
        <View className="bg-slate-100/80 rounded-2xl border border-slate-200/60 p-4">
          {applyData.verifications.map((item, idx) => (
            <View
              key={item}
              className={`flex-row items-center ${
                idx < applyData.verifications.length - 1 ? 'mb-2.5' : ''
              }`}
            >
              <MaterialCommunityIcons
                name="check-circle-outline"
                size={16}
                color="#059669"
              />
              <Text className="font-poppins text-xs text-slate-700 ml-2.5 flex-1">
                {item}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* ── Sticky Submit CTA ── */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4">
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-2xl py-3.5 flex-row items-center justify-center shadow-sm"
          onPress={() => {
            Alert.alert(
              'Application Submitted',
              `Applied to ${summary.roleTitle} at ${summary.companyName} using ${selectedResume.fileName}.`,
              [{ text: 'OK', onPress: () => router.replace('/(dashboard)/applications' as any) }],
            );
          }}
        >
          <MaterialCommunityIcons name="send-outline" size={16} color="#ffffff" />
          <Text className="font-poppins-bold text-xs text-white ml-2">
            Submit with {selectedResume.fileName}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
