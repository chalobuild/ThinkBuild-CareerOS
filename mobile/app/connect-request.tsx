import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { Alert, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useConnectStore } from '../stores/connectStore';

cssInterop(SafeAreaView, { className: 'style' });

const MAX_NOTE_LEN = 300;

export default function ConnectRequestScreen() {
  const router = useRouter();
  const {
    mentors,
    selectedMentorId,
    helpTopics,
    selectedHelpTopic,
    requestNote,
    shareNameDegree,
    shareReadinessSkills,
    shareResume,
    requestsLeftThisMonth,
    setSelectedHelpTopic,
    setRequestNote,
    toggleShareOption,
    submitConnectionRequest,
  } = useConnectStore();

  const mentor = mentors.find((m) => m.id === selectedMentorId) ?? mentors[0];
  const firstName = mentor.name.split(' ')[0];

  const handleRewriteWithTacie = () => {
    setRequestNote(
      `Hi ${firstName}, I am a final-year Computer Engineering student preparing for the Microsoft SDE interview. Could you share what the system design round was like for you?`
    );
  };

  const handleSend = () => {
    submitConnectionRequest();
    Alert.alert(
      'Request sent',
      `Your request has been sent to ${mentor.name}. Chat opens once ${firstName} accepts.`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      {/* ── Top Bar ── */}
      <View className="flex-row items-center px-4 py-3 bg-[#f8f9fe]">
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          className="w-9 h-9 items-center justify-center mr-2"
        >
          <MaterialCommunityIcons name="arrow-left" size={22} color="#0f172a" />
        </TouchableOpacity>
        <Text className="font-poppins-bold text-lg text-slate-900">
          Request to connect
        </Text>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Mentor Card ── */}
        <View className="bg-white rounded-2xl border border-slate-100 p-4 flex-row items-center mb-5">
          <View
            style={{ backgroundColor: mentor.avatarBg }}
            className="w-12 h-12 rounded-full items-center justify-center mr-3.5"
          >
            <Text className="font-poppins-bold text-sm text-white">{mentor.initials}</Text>
          </View>
          <View className="flex-1">
            <Text className="font-poppins-bold text-sm text-slate-900">
              {mentor.name}
            </Text>
            <Text className="font-poppins text-xs text-slate-600">
              {mentor.role} · {mentor.gradYear}
            </Text>
            <Text className="font-poppins-semibold text-[11px] text-emerald-700 mt-0.5">
              {mentor.replyTimeLabel}
            </Text>
          </View>
        </View>

        {/* ── Help Topics ── */}
        <Text className="font-poppins-bold text-sm text-slate-900 mb-2.5">
          What do you want help with?
        </Text>
        <View className="flex-row flex-wrap gap-2 mb-5">
          {helpTopics.map((topic) => {
            const isSelected = selectedHelpTopic === topic;
            return (
              <TouchableOpacity
                key={topic}
                activeOpacity={0.8}
                onPress={() => setSelectedHelpTopic(topic)}
                className={`rounded-full px-4 py-2 border ${
                  isSelected
                    ? 'bg-purple-50 border-[#6d28d9]'
                    : 'bg-white border-purple-200'
                }`}
              >
                <Text
                  className={`text-xs ${
                    isSelected
                      ? 'font-poppins-bold text-[#6d28d9]'
                      : 'font-poppins-medium text-[#6d28d9]'
                  }`}
                >
                  {topic}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Your Note ── */}
        <Text className="font-poppins-bold text-sm text-slate-900 mb-2">
          Your note
        </Text>
        <View className="bg-white rounded-2xl border border-purple-200 p-3.5 min-h-[120px]">
          <TextInput
            value={requestNote}
            onChangeText={(text) => setRequestNote(text.slice(0, MAX_NOTE_LEN))}
            multiline
            textAlignVertical="top"
            placeholder="Write a polite, specific note..."
            placeholderTextColor="#94a3b8"
            className="font-poppins text-xs text-slate-800 leading-5 min-h-[96px]"
          />
        </View>

        <View className="flex-row items-center justify-between mt-2 mb-5">
          <TouchableOpacity activeOpacity={0.7} onPress={handleRewriteWithTacie}>
            <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
              Rewrite with TACIE
            </Text>
          </TouchableOpacity>
          <Text className="font-poppins text-xs text-slate-500">
            {requestNote.length} of {MAX_NOTE_LEN}
          </Text>
        </View>

        {/* ── Share Checkboxes ── */}
        <Text className="font-poppins-bold text-sm text-slate-900 mb-3">
          Share with {firstName}
        </Text>
        <View className="gap-3 mb-5">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => toggleShareOption('nameDegree')}
            className="flex-row items-center"
          >
            <MaterialCommunityIcons
              name={shareNameDegree ? 'checkbox-marked' : 'checkbox-blank-outline'}
              size={22}
              color={shareNameDegree ? '#0284c7' : '#94a3b8'}
            />
            <Text className="font-poppins text-xs text-slate-800 ml-3 flex-1">
              Name, degree and graduation year
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => toggleShareOption('readinessSkills')}
            className="flex-row items-center"
          >
            <MaterialCommunityIcons
              name={shareReadinessSkills ? 'checkbox-marked' : 'checkbox-blank-outline'}
              size={22}
              color={shareReadinessSkills ? '#0284c7' : '#94a3b8'}
            />
            <Text className="font-poppins text-xs text-slate-800 ml-3 flex-1">
              Readiness summary and top skills
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => toggleShareOption('resume')}
            className="flex-row items-center"
          >
            <MaterialCommunityIcons
              name={shareResume ? 'checkbox-marked' : 'checkbox-blank-outline'}
              size={22}
              color={shareResume ? '#0284c7' : '#94a3b8'}
            />
            <Text className="font-poppins text-xs text-slate-800 ml-3 flex-1">
              Resume (only for referral and resume review)
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Safety Banner ── */}
        <View className="bg-amber-50 border border-amber-200/70 rounded-2xl p-3.5 mb-4">
          <Text className="font-poppins text-xs text-amber-900 leading-5">
            Chat opens only if {firstName} accepts. Be polite and specific. Requests that
            ask for money or off-platform contact are flagged. You have{' '}
            {requestsLeftThisMonth} requests left this month.
          </Text>
        </View>
      </ScrollView>

      {/* ── Sticky Bottom CTA ── */}
      <View className="px-4 pb-4 pt-2 bg-[#f8f9fe]">
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSend}
          className="bg-[#6d28d9] rounded-xl py-3.5 items-center justify-center"
        >
          <Text className="font-poppins-bold text-sm text-white">Send request</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
