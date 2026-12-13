import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useConnectStore } from '../stores/connectStore';

cssInterop(SafeAreaView, { className: 'style' });

export default function ConnectChatScreen() {
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const { chatMessages, sessionOffer, sendChatMessage, respondToSessionOffer } =
    useConnectStore();

  const handleSend = () => {
    if (!draft.trim()) return;
    sendChatMessage(draft);
    setDraft('');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* ── Top Bar ── */}
        <View className="flex-row items-center justify-between px-3 py-2.5 bg-white border-b border-slate-100">
          <View className="flex-row items-center flex-1">
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.back()}
              className="w-9 h-9 items-center justify-center mr-1"
            >
              <MaterialCommunityIcons name="arrow-left" size={22} color="#0f172a" />
            </TouchableOpacity>

            <View className="w-10 h-10 rounded-full bg-[#6d28d9] items-center justify-center mr-2.5">
              <Text className="font-poppins-bold text-xs text-white">PN</Text>
            </View>

            <View className="flex-1">
              <Text className="font-poppins-bold text-sm text-slate-900">
                Priya Nair
              </Text>
              <Text className="font-poppins text-[11px] text-slate-500">
                SDE II, Microsoft · Interview prep
              </Text>
            </View>
          </View>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() =>
              Alert.alert('Chat options', 'Report conversation or view mentor profile.')
            }
            className="w-9 h-9 items-center justify-center"
          >
            <MaterialCommunityIcons name="dots-vertical" size={20} color="#475569" />
          </TouchableOpacity>
        </View>

        {/* ── Privacy Notice Banner ── */}
        <View className="bg-[#f3e8ff] px-4 py-2.5 items-center">
          <Text className="font-poppins-medium text-[11px] text-[#6d28d9] text-center leading-4">
            Chats are private. Only reported or auto-flagged messages are seen by the
            placement cell.
          </Text>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
          showsVerticalScrollIndicator={false}
        >
          <Text className="font-poppins text-[11px] text-slate-500 text-center mb-4">
            Priya accepted your request · Today
          </Text>

          {/* ── Messages ── */}
          <View className="gap-3">
            {chatMessages.map((msg) => {
              const isStudent = msg.sender === 'student';
              return (
                <View
                  key={msg.id}
                  className={`max-w-[82%] rounded-2xl px-4 py-3 ${
                    isStudent
                      ? 'self-end bg-[#6d28d9] rounded-br-sm'
                      : 'self-start bg-white border border-slate-100 rounded-bl-sm'
                  }`}
                >
                  <Text
                    className={`font-poppins text-xs leading-5 ${
                      isStudent ? 'text-white' : 'text-slate-800'
                    }`}
                  >
                    {msg.text}
                  </Text>
                </View>
              );
            })}
          </View>

          {/* ── Session Offered Card ── */}
          {sessionOffer.dateTimeLabel ? (
            <View className="bg-white border border-purple-200 rounded-2xl p-4 mt-4 max-w-[88%]">
              <Text className="font-poppins-bold text-sm text-slate-900">
                Session offered
              </Text>
              <Text className="font-poppins text-xs text-slate-600 mt-1">
                {sessionOffer.dateTimeLabel}
              </Text>

              {sessionOffer.status === 'pending' ? (
                <View className="flex-row items-center gap-2.5 mt-3">
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => respondToSessionOffer('accepted')}
                    className="bg-[#6d28d9] rounded-xl px-5 py-2.5"
                  >
                    <Text className="font-poppins-semibold text-xs text-white">Accept</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => respondToSessionOffer('reschedule_requested')}
                    className="bg-white border border-purple-200 rounded-xl px-4 py-2.5"
                  >
                    <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                      Suggest another time
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View className="bg-emerald-50 rounded-xl px-3 py-2 mt-3 self-start">
                  <Text className="font-poppins-semibold text-xs text-emerald-700">
                    {sessionOffer.status === 'accepted'
                      ? 'Session confirmed for Friday, 5:00 PM'
                      : 'Reschedule suggestion sent'}
                  </Text>
                </View>
              )}
            </View>
          ) : null}
        </ScrollView>

        {/* ── Quick Replies + Composer ── */}
        <View className="px-4 pt-2 pb-3 bg-[#f8f9fe]">
          <View className="gap-2 mb-3 items-start">
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                sendChatMessage('Could you share what the interview format is like?')
              }
              className="bg-white border border-purple-200 rounded-full px-4 py-2"
            >
              <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                TACIE: ask about the interview format
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() =>
                sendChatMessage('Thank you so much for your time and guidance!')
              }
              className="bg-white border border-purple-200 rounded-full px-4 py-2"
            >
              <Text className="font-poppins-semibold text-xs text-[#6d28d9]">
                Send a thank-you
              </Text>
            </TouchableOpacity>
          </View>

          <View className="flex-row items-center gap-2.5">
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a message"
              placeholderTextColor="#94a3b8"
              className="flex-1 bg-white border border-purple-200 rounded-full px-4 py-2.5 font-poppins text-xs text-slate-900"
            />
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleSend}
              className="w-11 h-11 rounded-full bg-[#6d28d9] items-center justify-center"
            >
              <MaterialCommunityIcons name="send" size={18} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
