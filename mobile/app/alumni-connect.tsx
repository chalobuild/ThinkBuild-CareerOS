import { useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { Alert, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useConnectStore } from '../stores/connectStore';

cssInterop(SafeAreaView, { className: 'style' });

const DISABLED_STUDENT_FEATURES = [
  'Job applications',
  'Readiness index',
  'Drives and events',
  'Browse alumni',
];

export default function AlumniConnectScreen() {
  const router = useRouter();
  const {
    openToRequests,
    monthlyLimit,
    monthlyUsed,
    alumniTopics,
    incomingRequests,
    alumniActiveChats,
    setOpenToRequests,
    handleIncomingRequest,
  } = useConnectStore();

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ── */}
        <View className="mb-4">
          <View className="flex-row items-center justify-between">
            <Text className="font-poppins-bold text-[22px] text-slate-900">Connect</Text>
            <View className="bg-emerald-100 rounded-full px-3 py-1">
              <Text className="font-poppins-semibold text-[11px] text-emerald-700">
                Alumni · Class of 2022
              </Text>
            </View>
          </View>
          <Text className="font-poppins text-xs text-slate-500 mt-1">
            Help current SITRC students, on your terms.
          </Text>
        </View>

        {/* ── Open to requests Card ── */}
        <View className="bg-white rounded-2xl border border-slate-100 p-4 mb-5">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="font-poppins-bold text-sm text-slate-900">
                Open to requests
              </Text>
              <Text className="font-poppins text-xs text-slate-500 mt-0.5">
                Students can find you and send requests.
              </Text>
            </View>
            <Switch
              value={openToRequests}
              onValueChange={setOpenToRequests}
              trackColor={{ false: '#cbd5e1', true: '#6d28d9' }}
              thumbColor="#ffffff"
            />
          </View>

          <View className="flex-row items-center justify-between mt-4 pt-3 border-t border-slate-100">
            <Text className="font-poppins text-xs text-slate-500">Monthly limit</Text>
            <Text className="font-poppins-bold text-xs text-slate-900">
              {monthlyLimit} requests ({monthlyUsed} used)
            </Text>
          </View>

          <View className="flex-row flex-wrap gap-1.5 mt-3">
            {alumniTopics.map((topic) => (
              <View key={topic} className="bg-purple-50 rounded-full px-3 py-1">
                <Text className="font-poppins-semibold text-[11px] text-[#6d28d9]">
                  {topic}
                </Text>
              </View>
            ))}
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() =>
              Alert.alert(
                'Edit topics and availability',
                'Manage your mentorship topics and monthly request cap.'
              )
            }
            className="bg-white border border-purple-200 rounded-xl py-2.5 items-center mt-3.5"
          >
            <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
              Edit topics and availability
            </Text>
          </TouchableOpacity>
        </View>

        {/* ── Requests for you ── */}
        <Text className="font-poppins-bold text-base text-slate-900 mb-3">
          Requests for you
        </Text>

        <View className="gap-3.5 mb-5">
          {incomingRequests.map((req) => (
            <View
              key={req.id}
              className="bg-white rounded-2xl border border-slate-100 p-4"
            >
              <View className="flex-row items-center">
                <View
                  style={{ backgroundColor: req.avatarBg }}
                  className="w-11 h-11 rounded-full items-center justify-center mr-3"
                >
                  <Text className="font-poppins-bold text-xs text-white">
                    {req.initials}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="font-poppins-bold text-sm text-slate-900">
                    {req.studentName}
                  </Text>
                  <Text className="font-poppins text-xs text-slate-500">
                    {req.department} · {req.gradYear} · Readiness {req.readinessPercent}%
                  </Text>
                </View>
              </View>

              <View className="bg-purple-50 rounded-full px-2.5 py-1 self-start mt-3">
                <Text className="font-poppins-semibold text-[11px] text-[#6d28d9]">
                  {req.topic}
                </Text>
              </View>

              <Text className="font-poppins text-xs text-slate-700 leading-5 mt-2.5">
                {req.message}
              </Text>

              {req.status === 'pending' ? (
                <View className="flex-row items-center mt-3.5">
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleIncomingRequest(req.id, 'accepted')}
                    className="bg-[#6d28d9] rounded-xl px-5 py-2.5"
                  >
                    <Text className="font-poppins-semibold text-xs text-white">Accept</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleIncomingRequest(req.id, 'declined')}
                    className="bg-white border border-purple-200 rounded-xl px-4 py-2.5 ml-2.5"
                  >
                    <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                      Decline politely
                    </Text>
                  </TouchableOpacity>

                  {req.canReport ? (
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => handleIncomingRequest(req.id, 'reported')}
                      className="ml-auto py-2 px-2"
                    >
                      <Text className="font-poppins-semibold text-xs text-red-600">
                        Report
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : (
                <View className="bg-slate-100 rounded-xl px-3 py-2 mt-3 self-start">
                  <Text className="font-poppins-semibold text-xs text-slate-700 capitalize">
                    Request {req.status}
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>

        {/* ── Active chats ── */}
        <Text className="font-poppins-bold text-base text-slate-900 mb-3">
          Active chats
        </Text>

        <View className="gap-3 mb-5">
          {alumniActiveChats.map((chat) => (
            <TouchableOpacity
              key={chat.id}
              activeOpacity={0.85}
              onPress={() => router.push('/connect-chat' as any)}
              className="bg-white rounded-2xl border border-slate-100 p-4"
            >
              <Text className="font-poppins-bold text-sm text-slate-900">{chat.name}</Text>
              <Text className="font-poppins text-xs text-slate-500 mt-0.5">
                {chat.lastMessage}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Not available for alumni ── */}
        <View className="bg-white/60 border border-dashed border-slate-300 rounded-2xl p-4">
          <Text className="font-poppins-bold text-sm text-slate-900">
            Not available for alumni
          </Text>
          <Text className="font-poppins text-xs text-slate-500 mt-0.5 mb-3">
            These student features are switched off in this view.
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {DISABLED_STUDENT_FEATURES.map((feature) => (
              <View key={feature} className="bg-slate-100 rounded-full px-3 py-1">
                <Text className="font-poppins text-[11px] text-slate-500">
                  {feature}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>

      {/* ── Alumni Bottom Nav Bar ── */}
      <View className="flex-row bg-white border-t border-slate-100 py-3.5 px-6 justify-around">
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.push('/(dashboard)/home' as any)}
        >
          <Text className="font-poppins-medium text-xs text-slate-500">Home</Text>
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.7}>
          <Text className="font-poppins-bold text-xs text-[#6d28d9]">Connect</Text>
        </TouchableOpacity>
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.push('/(dashboard)/profile' as any)}
        >
          <Text className="font-poppins-medium text-xs text-slate-500">Profile</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
