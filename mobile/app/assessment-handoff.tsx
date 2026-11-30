import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { cssInterop } from 'nativewind';
import { useRouter } from 'expo-router';
import { useCodingLabStore } from '../stores/codingLabStore';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

export default function AssessmentHandoffScreen() {
  const router = useRouter();
  const handoff = useCodingLabStore((s) => s.handoff);

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      {/* ── Header ── */}
      <View className="flex-row items-center justify-between px-4 pt-2 pb-3">
        <TouchableOpacity
          activeOpacity={0.7}
          className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons name="chevron-left" size={22} color="#0f172a" />
        </TouchableOpacity>

        <Text className="font-poppins-bold text-lg text-slate-900">
          {handoff.screenTitle}
        </Text>

        <View className="w-9 h-9" />
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Hero Laptop Card ── */}
        <LinearGradient
          colors={['#4C1D95', '#6D28D9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 22, padding: 20 }}
          className="w-full items-center mb-5 shadow-md"
        >
          <View className="w-12 h-12 rounded-2xl bg-white/15 items-center justify-center mb-3">
            <MaterialCommunityIcons name="laptop" size={26} color="#ffffff" />
          </View>

          <Text className="font-poppins-bold text-lg text-white text-center mb-1.5">
            {handoff.heroTitle}
          </Text>

          <Text className="font-poppins text-xs text-purple-200 text-center leading-4 mb-4">
            {handoff.heroDescription}
          </Text>

          <View className="bg-white/20 rounded-full px-4 py-1.5">
            <Text className="font-poppins-semibold text-xs text-white">
              {handoff.schedulePill}
            </Text>
          </View>
        </LinearGradient>

        {/* ── How to take it ── */}
        <Text className="font-poppins-bold text-sm text-slate-900 mb-3">
          {handoff.howToTitle}
        </Text>

        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4 mb-5">
          {handoff.steps.map((step, idx) => (
            <View
              key={step.number}
              className={`flex-row items-start ${
                idx < handoff.steps.length - 1 ? 'mb-3.5' : ''
              }`}
            >
              <View className="w-6 h-6 rounded-full bg-purple-100 items-center justify-center mr-3 mt-0.5">
                <Text className="font-poppins-bold text-xs text-brand">{step.number}</Text>
              </View>
              <View className="flex-1">
                <Text className="font-poppins-bold text-xs text-slate-900 mb-0.5">
                  {step.title}
                </Text>
                <Text className="font-poppins text-[11px] text-slate-500 leading-4">
                  {step.description}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ── Set up your laptop ── */}
        <Text className="font-poppins-bold text-sm text-slate-900 mb-3">
          {handoff.setupTitle}
        </Text>

        <View className="bg-white rounded-2xl border border-slate-200/70 shadow-sm p-4">
          {handoff.setupChecklist.map((item, idx) => (
            <View
              key={item}
              className={`flex-row items-center ${
                idx < handoff.setupChecklist.length - 1 ? 'mb-2.5' : ''
              }`}
            >
              <MaterialCommunityIcons name="check" size={16} color="#059669" />
              <Text className="font-poppins text-xs text-slate-700 ml-2.5 flex-1">
                {item}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* ── Bottom Sticky Buttons ── */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4">
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#6d28d9] rounded-xl py-3.5 items-center mb-2.5"
          onPress={() =>
            Alert.alert('Link Sent', `Assessment link emailed for ${handoff.screenTitle}.`)
          }
        >
          <Text className="font-poppins-bold text-xs text-white">
            {handoff.primaryButtonLabel}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.75}
          className="bg-white border border-slate-200 rounded-xl py-3.5 items-center"
          onPress={() =>
            Alert.alert('Reminder Set', "We'll remind you 30 minutes before the test.")
          }
        >
          <Text className="font-poppins-semibold text-xs text-slate-800">
            {handoff.secondaryButtonLabel}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
