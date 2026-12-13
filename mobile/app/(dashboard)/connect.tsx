import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { useEffect, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useConnectStore } from '../../stores/connectStore';
import type { ConnectTab } from '../../types/connect';

cssInterop(SafeAreaView, { className: 'style' });

const TABS: { key: ConnectTab; label: string }[] = [
  { key: 'for_you', label: 'For you' },
  { key: 'browse', label: 'Browse' },
  { key: 'chats', label: 'Chats' },
  { key: 'network', label: 'Network' },
];

export default function ConnectScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const {
    activeTab,
    mentors,
    sentRequestIds,
    chatMessages,
    setActiveTab,
    selectMentor,
    fetchMentors,
  } = useConnectStore();

  useEffect(() => {
    void fetchMentors();
  }, [fetchMentors]);

  const filteredMentors = mentors.filter(
    (m) =>
      m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.topics.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const handleRequestPress = (mentorId: string) => {
    selectMentor(mentorId);
    router.push('/connect-request' as any);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      {/* ── Header ── */}
      <View className="px-4 pt-3 pb-2 bg-[#f8f9fe]">
        <View className="flex-row items-center justify-between">
          <Text className="font-poppins-bold text-[22px] text-slate-900">Connect</Text>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/alumni-connect' as any)}
            className="bg-purple-100 rounded-full px-3 py-1"
          >
            <Text className="font-poppins-semibold text-[11px] text-[#6d28d9]">
              SITRC alumni only
            </Text>
          </TouchableOpacity>
        </View>
        <Text className="font-poppins text-xs text-slate-500 mt-1 leading-4">
          Learn from graduates who have been where you want to go.
        </Text>
      </View>

      {/* ── Segmented Tabs ── */}
      <View className="flex-row border-b border-slate-200 px-4 bg-[#f8f9fe]">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              activeOpacity={0.7}
              onPress={() => setActiveTab(tab.key)}
              className={`flex-1 items-center py-3 border-b-2 ${
                isActive ? 'border-[#6d28d9]' : 'border-transparent'
              }`}
            >
              <Text
                className={`text-xs ${
                  isActive
                    ? 'font-poppins-bold text-[#6d28d9]'
                    : 'font-poppins-medium text-slate-500'
                }`}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'for_you' ? (
          <>
            {/* ── TACIE Suggests Banner ── */}
            <View className="bg-[#f5f3ff] border border-purple-200/80 rounded-2xl p-4 mb-4">
              <Text className="font-poppins-bold text-[11px] text-[#6d28d9] uppercase tracking-wider mb-1">
                TACIE SUGGESTS
              </Text>
              <Text className="font-poppins text-xs text-slate-700 leading-5">
                You are targeting Microsoft SDE. These{' '}
                <Text className="font-poppins-bold text-slate-900">alumni</Text> can tell
                you <Text className="font-poppins-bold text-slate-900">what the</Text>{' '}
                interview is really like.
              </Text>
            </View>

            {/* ── Mentor Cards ── */}
            {mentors.map((mentor) => {
              const alreadySent = sentRequestIds.includes(mentor.id);
              return (
                <View
                  key={mentor.id}
                  className="bg-white rounded-2xl border border-slate-100 p-4 mb-3.5"
                >
                  <View className="flex-row items-center">
                    <View
                      style={{ backgroundColor: mentor.avatarBg }}
                      className="w-12 h-12 rounded-full items-center justify-center mr-3"
                    >
                      <Text className="font-poppins-bold text-sm text-white">
                        {mentor.initials}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="font-poppins-bold text-sm text-slate-900">
                        {mentor.name}
                      </Text>
                      <Text className="font-poppins text-xs text-slate-600">
                        {mentor.role}
                      </Text>
                      <Text className="font-poppins text-[11px] text-slate-500">
                        {mentor.department} · {mentor.gradYear}
                      </Text>
                    </View>
                  </View>

                  <View className="bg-[#f8f7ff] rounded-xl px-3 py-2.5 mt-3">
                    <Text className="font-poppins text-xs text-slate-700 leading-4">
                      {mentor.matchReason}
                    </Text>
                  </View>

                  <View className="flex-row flex-wrap mt-3 gap-1.5">
                    {mentor.topics.map((topic) => (
                      <View
                        key={topic}
                        className="bg-purple-50 rounded-full px-2.5 py-1"
                      >
                        <Text className="font-poppins-medium text-[11px] text-[#6d28d9]">
                          {topic}
                        </Text>
                      </View>
                    ))}
                  </View>

                  <View className="flex-row items-center justify-between mt-3.5">
                    <Text className="font-poppins-semibold text-xs text-emerald-700">
                      {mentor.availabilityLabel}
                    </Text>

                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => handleRequestPress(mentor.id)}
                      className={`rounded-xl px-5 py-2.5 ${
                        alreadySent ? 'bg-purple-100' : 'bg-[#6d28d9]'
                      }`}
                    >
                      <Text
                        className={`font-poppins-semibold text-xs ${
                          alreadySent ? 'text-[#6d28d9]' : 'text-white'
                        }`}
                      >
                        {alreadySent ? 'Requested' : 'Request'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </>
        ) : null}

        {activeTab === 'browse' ? (
          <>
            <View className="flex-row items-center bg-white border border-slate-200 rounded-xl px-3 py-2 mb-4">
              <MaterialCommunityIcons name="magnify" size={18} color="#64748b" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search alumni by company, role, or topic..."
                placeholderTextColor="#94a3b8"
                className="flex-1 ml-2 font-poppins text-xs text-slate-900"
              />
            </View>

            {filteredMentors.map((mentor) => (
              <View
                key={mentor.id}
                className="bg-white rounded-2xl border border-slate-100 p-4 mb-3"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center flex-1 mr-2">
                    <View
                      style={{ backgroundColor: mentor.avatarBg }}
                      className="w-10 h-10 rounded-full items-center justify-center mr-3"
                    >
                      <Text className="font-poppins-bold text-xs text-white">
                        {mentor.initials}
                      </Text>
                    </View>
                    <View className="flex-1">
                      <Text className="font-poppins-bold text-sm text-slate-900">
                        {mentor.name}
                      </Text>
                      <Text className="font-poppins text-xs text-slate-500">
                        {mentor.role} · {mentor.gradYear}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => handleRequestPress(mentor.id)}
                    className="bg-[#6d28d9] rounded-xl px-4 py-2"
                  >
                    <Text className="font-poppins-semibold text-xs text-white">
                      Request
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </>
        ) : null}

        {activeTab === 'chats' ? (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => router.push('/connect-chat' as any)}
            className="bg-white rounded-2xl border border-slate-100 p-4 flex-row items-center"
          >
            <View className="w-12 h-12 rounded-full bg-[#6d28d9] items-center justify-center mr-3">
              <Text className="font-poppins-bold text-sm text-white">PN</Text>
            </View>
            <View className="flex-1">
              <View className="flex-row items-center justify-between">
                <Text className="font-poppins-bold text-sm text-slate-900">
                  Priya Nair
                </Text>
                <Text className="font-poppins text-[11px] text-slate-400">Today</Text>
              </View>
              <Text className="font-poppins text-[11px] text-[#6d28d9]">
                SDE II, Microsoft · Interview prep
              </Text>
              <Text
                numberOfLines={1}
                className="font-poppins text-xs text-slate-500 mt-1"
              >
                {chatMessages[chatMessages.length - 1]?.text}
              </Text>
            </View>
          </TouchableOpacity>
        ) : null}

        {activeTab === 'network' ? (
          <View className="gap-3">
            <View className="bg-white rounded-2xl border border-slate-100 p-4">
              <Text className="font-poppins-bold text-sm text-slate-900">
                Your SITRC Connections
              </Text>
              <Text className="font-poppins text-xs text-slate-500 mt-1">
                1 active alumni mentor · Priya Nair (Microsoft)
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push('/connect-chat' as any)}
                className="bg-purple-50 rounded-xl py-2.5 items-center mt-3"
              >
                <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                  Open chat with Priya Nair
                </Text>
              </TouchableOpacity>
            </View>

            <View className="bg-white rounded-2xl border border-slate-100 p-4">
              <Text className="font-poppins-bold text-sm text-slate-900">
                Alumni Mentor Mode
              </Text>
              <Text className="font-poppins text-xs text-slate-500 mt-1">
                Preview the Alumni Connect experience for graduates.
              </Text>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push('/alumni-connect' as any)}
                className="bg-[#6d28d9] rounded-xl py-2.5 items-center mt-3"
              >
                <Text className="font-poppins-semibold text-xs text-white">
                  Switch to Alumni Connect view
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
