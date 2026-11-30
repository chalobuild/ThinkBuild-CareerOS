import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';
import { useRouter } from 'expo-router';
import { useAcademicsStore } from '../stores/academicsStore';
import SGPABarChart from '../components/SGPABarChart';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

const trendConfig: Record<string, { label: string; bg: string; text: string }> = {
  rising: { label: 'Rising trend', bg: 'bg-emerald-50', text: 'text-emerald-600' },
  stable: { label: 'Stable', bg: 'bg-amber-50', text: 'text-amber-600' },
  declining: { label: 'Declining', bg: 'bg-red-50', text: 'text-red-500' },
};

export default function AcademicsScreen() {
  const router = useRouter();
  const summary = useAcademicsStore((s) => s.summary);
  const semesters = useAcademicsStore((s) => s.semesters);
  const trend = useAcademicsStore((s) => s.trend);
  const inProgressNote = useAcademicsStore((s) => s.inProgressNote);
  const records = useAcademicsStore((s) => s.records);
  const documents = useAcademicsStore((s) => s.documents);

  const trendStyle = trendConfig[trend] ?? trendConfig.stable;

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

          <Text className="font-poppins-bold text-lg text-slate-900">Academics</Text>

          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center"
            onPress={() => handleAction('Options', 'More options...')}
          >
            <MaterialCommunityIcons name="dots-horizontal" size={20} color="#0f172a" />
          </TouchableOpacity>
        </View>

        {/* ── CGPA Hero Card ── */}
        <View className="px-4 mb-5">
          <LinearGradient
            colors={['#4C1D95', '#6D28D9']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 22, padding: 20 }}
            className="w-full"
          >
            {/* CGPA Label */}
            <Text className="font-poppins-bold text-[10px] tracking-wider text-purple-200 uppercase mb-1">
              CGPA
            </Text>

            {/* Stats Row */}
            <View className="flex-row items-end mb-3">
              {/* Large CGPA */}
              <View className="flex-1">
                <Text className="font-poppins-bold text-4xl text-white leading-10">
                  {summary.cgpa}
                  <Text className="font-poppins text-lg text-purple-200">
                    {' '}/ {summary.cgpaScale}
                  </Text>
                </Text>
              </View>

              {/* Backlogs + Semesters */}
              <View className="items-center mx-4">
                <Text className="font-poppins-bold text-xl text-white">
                  {summary.liveBacklogs}
                </Text>
                <Text className="font-poppins text-[10px] text-purple-200">Live backlogs</Text>
              </View>

              <View className="items-center">
                <Text className="font-poppins-bold text-xl text-white">
                  {summary.completedSemesters}/{summary.totalSemesters}
                </Text>
                <Text className="font-poppins text-[10px] text-purple-200">Semesters</Text>
              </View>
            </View>

            {/* Verified Badge */}
            <View className="flex-row items-center bg-white/15 self-start rounded-full px-3 py-1.5">
              <MaterialCommunityIcons name="check-decagram" size={13} color="#ffffff" />
              <Text className="font-poppins-semibold text-[11px] text-white ml-1.5">
                {summary.verifiedBy}
              </Text>
            </View>
          </LinearGradient>
        </View>

        {/* ── Semester SGPA Card ── */}
        <View className="mx-4 mb-5 bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
          {/* Title Row */}
          <View className="flex-row items-center justify-between mb-2">
            <Text className="font-poppins-bold text-base text-slate-900">Semester SGPA</Text>
            <View className={`rounded-full px-2.5 py-1 ${trendStyle.bg}`}>
              <Text className={`font-poppins-semibold text-[11px] ${trendStyle.text}`}>
                {trendStyle.label}
              </Text>
            </View>
          </View>

          {/* Bar Chart */}
          <SGPABarChart semesters={semesters} />

          {/* In-progress note */}
          {inProgressNote ? (
            <Text className="font-poppins text-[11px] text-slate-400 leading-4">
              {inProgressNote}
            </Text>
          ) : null}
        </View>

        {/* ── Records Section ── */}
        <View className="px-4 mb-4">
          <Text className="font-poppins-bold text-base text-slate-900 mb-3">Records</Text>

          <View className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {records.map((record, index) => (
              <TouchableOpacity
                key={record.id}
                activeOpacity={0.6}
                className={`flex-row items-center px-4 py-3.5 ${
                  index < records.length - 1 ? 'border-b border-slate-100' : ''
                }`}
                onPress={() =>
                  handleAction(record.title, `Viewing ${record.title} details...`)
                }
              >
                <View className="w-9 h-9 rounded-xl bg-purple-50 items-center justify-center mr-3">
                  <MaterialCommunityIcons
                    name={record.icon as any}
                    size={18}
                    color="#6d28d9"
                  />
                </View>
                <View className="flex-1 mr-2">
                  <Text className="font-poppins-bold text-sm text-slate-900">
                    {record.title}
                  </Text>
                  <Text className="font-poppins text-xs text-slate-500">{record.subtitle}</Text>
                </View>
                <Text className="font-poppins-bold text-base text-slate-900 mr-1">
                  {record.score}
                </Text>
                <MaterialCommunityIcons name="chevron-right" size={18} color="#94a3b8" />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Documents Section ── */}
        <View className="px-4">
          <Text className="font-poppins-bold text-base text-slate-900 mb-3">Documents</Text>

          <View className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            {documents.map((doc, index) => (
              <TouchableOpacity
                key={doc.id}
                activeOpacity={0.6}
                className={`flex-row items-center px-4 py-3.5 ${
                  index < documents.length - 1 ? 'border-b border-slate-100' : ''
                }`}
                onPress={() =>
                  handleAction(doc.title, `Viewing ${doc.title}...`)
                }
              >
                <View className="w-9 h-9 rounded-xl bg-purple-50 items-center justify-center mr-3">
                  <MaterialCommunityIcons
                    name={doc.icon as any}
                    size={18}
                    color="#6d28d9"
                  />
                </View>
                <View className="flex-1">
                  <Text className="font-poppins-bold text-sm text-slate-900">{doc.title}</Text>
                  <Text className="font-poppins text-xs text-slate-500">
                    {doc.fileCount} files{doc.verified ? ' · Verified' : ''}
                  </Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color="#94a3b8" />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
