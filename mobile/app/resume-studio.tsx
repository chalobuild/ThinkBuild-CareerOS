import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useResumeStudioStore } from '../stores/resumeStudioStore';
import type { ResumeStudioTab } from '../types/resumeStudio';
import SuggestionList from '../components/SuggestionList';
import SuggestedEditList from '../components/SuggestedEditList';
import LiveEditorView from '../components/LiveEditorView';
import FixesTabView from '../components/FixesTabView';
import VersionsTabView from '../components/VersionsTabView';
import RecruiterTabView from '../components/RecruiterTabView';

export default function ResumeStudioScreen() {
  const router = useRouter();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const targets = useResumeStudioStore((s) => s.targets);
  const selectedTargetId = useResumeStudioStore((s) => s.selectedTargetId);
  const selectTarget = useResumeStudioStore((s) => s.selectTarget);
  const activeTab = useResumeStudioStore((s) => s.activeTab);
  const setActiveTab = useResumeStudioStore((s) => s.setActiveTab);
  const messages = useResumeStudioStore((s) => s.messages);
  const quickActions = useResumeStudioStore((s) => s.quickActions);
  const inputText = useResumeStudioStore((s) => s.inputText);
  const setInputText = useResumeStudioStore((s) => s.setInputText);
  const sendMessage = useResumeStudioStore((s) => s.sendMessage);
  const dismissSuggestion = useResumeStudioStore((s) => s.dismissSuggestion);
  const toggleReviewSuggestedEdit = useResumeStudioStore(
    (s) => s.toggleReviewSuggestedEdit,
  );
  const acceptSuggestedEdit = useResumeStudioStore((s) => s.acceptSuggestedEdit);
  const rejectSuggestedEdit = useResumeStudioStore((s) => s.rejectSuggestedEdit);
  const iterateSuggestedEdit = useResumeStudioStore((s) => s.iterateSuggestedEdit);

  const documentContent = useResumeStudioStore((s) => s.documentContent);
  const editorChanges = useResumeStudioStore((s) => s.editorChanges);
  const activeChangeIndex = useResumeStudioStore((s) => s.activeChangeIndex);
  const acceptEditorChange = useResumeStudioStore((s) => s.acceptEditorChange);
  const rejectEditorChange = useResumeStudioStore((s) => s.rejectEditorChange);
  const acceptCurrentChange = useResumeStudioStore((s) => s.acceptCurrentChange);
  const rejectCurrentChange = useResumeStudioStore((s) => s.rejectCurrentChange);

  const fixesHeaderSubtext = useResumeStudioStore((s) => s.fixesHeaderSubtext);
  const fixes = useResumeStudioStore((s) => s.fixes);
  const dismissFix = useResumeStudioStore((s) => s.dismissFix);

  const driveVersions = useResumeStudioStore((s) => s.driveVersions);
  const duplicateDriveVersion = useResumeStudioStore((s) => s.duplicateDriveVersion);
  const createNewDriveVersion = useResumeStudioStore((s) => s.createNewDriveVersion);

  const recruiterView = useResumeStudioStore((s) => s.recruiterView);
  const uploadAndIngestResume = useResumeStudioStore((s) => s.uploadAndIngestResume);
  const conversationId = useResumeStudioStore((s) => s.conversationId);
  const sessions = useResumeStudioStore((s) => s.sessions);
  const isSending = useResumeStudioStore((s) => s.isSending);
  const isUploading = useResumeStudioStore((s) => s.isUploading);
  const isSavingDoc = useResumeStudioStore((s) => s.isSavingDoc);
  const fetchSessions = useResumeStudioStore((s) => s.fetchSessions);
  const selectSession = useResumeStudioStore((s) => s.selectSession);
  const startNewChat = useResumeStudioStore((s) => s.startNewChat);
  const updateDocumentText = useResumeStudioStore((s) => s.updateDocumentText);
  const saveDocumentText = useResumeStudioStore((s) => s.saveDocumentText);
  const [showSessionPicker, setShowSessionPicker] = useState(false);

  useEffect(() => {
    void fetchSessions();
  }, [fetchSessions]);

  const activeTarget = targets.find((t) => t.id === selectedTargetId) ?? targets[0];
  const activeSession = sessions.find((s) => s.id === conversationId);

  const tabs: { id: ResumeStudioTab; label: string; count?: number }[] = [
    { id: 'chat', label: 'Chat' },
    { id: 'fixes', label: 'Fixes', count: fixes.length },
    { id: 'editor', label: 'Editor' },
    { id: 'versions', label: 'Versions' },
    { id: 'recruiter', label: 'Recruiter' },
  ];

  const handleSend = (text?: string) => {
    const payload = text ?? inputText;
    if (!payload.trim()) return;
    sendMessage(payload);
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const handleCycleTarget = () => {
    const currentIdx = targets.findIndex((t) => t.id === activeTarget.id);
    const nextTarget = targets[(currentIdx + 1) % targets.length];
    selectTarget(nextTarget.id);
  };

  const handleUploadResume = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.pdf,.docx,.txt';
      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const formData = new FormData();
        formData.append('file', file);
        try {
          await uploadAndIngestResume(formData);
        } catch (err) {
          Alert.alert(
            'Upload Failed',
            err instanceof Error ? err.message : 'Unable to analyze resume.'
          );
        }
      };
      input.click();
      return;
    }

    Alert.alert(
      'Upload Resume',
      'Select a PDF or DOCX resume to ingest and score with TACIE.'
    );
  };

  /* ── Live Editor Mode ── */
  if (activeTab === 'editor') {
    return (
      <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
        <View className="flex-row items-center justify-between px-4 pt-2 pb-3">
          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
            onPress={() => setActiveTab('chat')}
          >
            <MaterialCommunityIcons name="chevron-left" size={22} color="#0f172a" />
          </TouchableOpacity>

          <Text className="font-poppins-bold text-lg text-slate-900">Live editor</Text>

          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
            onPress={() => router.push('/resume-templates' as any)}
          >
            <MaterialCommunityIcons name="view-grid-outline" size={18} color="#0f172a" />
          </TouchableOpacity>
        </View>

        <LiveEditorView
          target={activeTarget}
          documentContent={documentContent}
          changes={editorChanges}
          activeChangeIndex={activeChangeIndex}
          isSaving={isSavingDoc}
          onChangeDocumentText={updateDocumentText}
          onSaveDocument={() => void saveDocumentText()}
          onAcceptChange={acceptEditorChange}
          onRejectChange={rejectEditorChange}
          onAcceptCurrent={acceptCurrentChange}
          onRejectCurrent={rejectCurrentChange}
          onAskTacie={() => setActiveTab('chat')}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* ── Header ── */}
        <View className="flex-row items-center justify-between px-4 pt-2 pb-3">
          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
            onPress={() => router.back()}
          >
            <MaterialCommunityIcons name="chevron-left" size={22} color="#0f172a" />
          </TouchableOpacity>

          <View className="flex-row items-center">
            <Text className="font-poppins-bold text-lg text-slate-900">Resume Studio</Text>
            <View className="ml-2 flex-row items-center bg-purple-100 rounded-full px-2.5 py-0.5">
              <MaterialCommunityIcons name="creation" size={11} color="#6d28d9" />
              <Text className="font-poppins-bold text-[10px] text-brand ml-1">TACIE</Text>
            </View>
          </View>

          <View className="flex-row items-center gap-2">
            <TouchableOpacity
              activeOpacity={0.7}
              className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
              onPress={() => void startNewChat()}
              accessibilityLabel="New chat"
            >
              <MaterialCommunityIcons name="comment-plus-outline" size={18} color="#0f172a" />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
              onPress={handleUploadResume}
              accessibilityLabel="Upload resume"
            >
              <MaterialCommunityIcons name="file-upload-outline" size={19} color="#6d28d9" />
            </TouchableOpacity>
            <TouchableOpacity
              activeOpacity={0.7}
              className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
              onPress={() => router.push('/resume-templates' as any)}
            >
              <MaterialCommunityIcons name="dots-horizontal" size={20} color="#0f172a" />
            </TouchableOpacity>
          </View>
        </View>

        {/* ── Compact Context Strip (Target + Active Resume Switcher) ── */}
        <View className="mx-4 mb-2.5 flex-row items-center justify-between gap-2">
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleCycleTarget}
            className="flex-1 bg-white rounded-xl px-3 py-2 border border-slate-200/80 flex-row items-center justify-between"
          >
            <View className="flex-row items-center flex-1 mr-1">
              <Text className="font-poppins-semibold text-xs text-slate-900" numberOfLines={1}>
                {activeTarget.company} · {activeTarget.role}
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={14} color="#64748b" />
            </View>
            <View className="bg-emerald-50 rounded-full px-2 py-0.5">
              <Text className="font-poppins-bold text-[10px] text-emerald-700">
                ATS {activeTarget.currentAts}→{activeTarget.projectedAts}
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setShowSessionPicker(true)}
            className="bg-white rounded-xl px-3 py-2 border border-slate-200/80 flex-row items-center max-w-[44%]"
          >
            <MaterialCommunityIcons
              name="file-document-outline"
              size={14}
              color="#6d28d9"
            />
            <Text
              className="font-poppins-medium text-xs text-slate-700 mx-1.5"
              numberOfLines={1}
            >
              {activeSession?.fileName ?? 'Resumes'}
            </Text>
            <MaterialCommunityIcons name="chevron-down" size={14} color="#64748b" />
          </TouchableOpacity>
        </View>

        {/* ── Segmented Tabs ── */}
        <View className="mx-4 mb-3">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="bg-[#edeff7] p-1 rounded-2xl"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <TouchableOpacity
                  key={tab.id}
                  activeOpacity={0.7}
                  className={`flex-row items-center justify-center px-3.5 py-2 rounded-xl ${
                    isActive ? 'bg-white shadow-sm' : ''
                  }`}
                  onPress={() => setActiveTab(tab.id)}
                >
                  <Text
                    className={`font-poppins-semibold text-xs ${
                      isActive ? 'text-slate-900' : 'text-slate-500'
                    }`}
                  >
                    {tab.label}
                  </Text>
                  {typeof tab.count === 'number' && tab.count > 0 ? (
                    <View className="ml-1.5 bg-purple-100 rounded-full px-1.5 py-0.5">
                      <Text className="font-poppins-bold text-[10px] text-brand leading-3">
                        {tab.count}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* ── Tab Content ── */}
        {activeTab === 'chat' ? (
          <>
            <ScrollView
              ref={scrollRef}
              className="flex-1 px-4"
              contentContainerStyle={{ paddingTop: 4, paddingBottom: 16 }}
              showsVerticalScrollIndicator={false}
            >
              {messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <View key={msg.id} className="items-end mt-3">
                      <View className="bg-[#6d28d9] rounded-2xl rounded-tr-sm px-4 py-3 max-w-[85%] shadow-sm">
                        <Text className="font-poppins-medium text-xs text-white leading-5">
                          {msg.text}
                        </Text>
                      </View>
                    </View>
                  );
                }

                return (
                  <View key={msg.id} className="mt-2">
                    <View className="flex-row items-start">
                      <View className="w-7 h-7 rounded-full bg-[#6d28d9] items-center justify-center mr-2 mt-0.5">
                        <MaterialCommunityIcons name="creation" size={14} color="#ffffff" />
                      </View>
                      <View className="flex-1 bg-white rounded-2xl rounded-tl-sm p-3.5 border border-slate-100 shadow-sm">
                        <Text className="font-poppins text-xs text-slate-800 leading-5">
                          {msg.text}
                        </Text>
                      </View>
                    </View>

                    {msg.suggestions && msg.suggestions.length > 0 ? (
                      <SuggestionList
                        suggestions={msg.suggestions}
                        messageId={msg.id}
                        onReviewInEditor={() => setActiveTab('editor')}
                        onSkip={dismissSuggestion}
                        onTakeAssessment={(sug) =>
                          Alert.alert('Assessment', `Opening ${sug.title} assessment...`)
                        }
                      />
                    ) : null}

                    {msg.suggestedEdits && msg.suggestedEdits.length > 0 ? (
                      <SuggestedEditList
                        edits={msg.suggestedEdits}
                        messageId={msg.id}
                        onToggleReview={toggleReviewSuggestedEdit}
                        onAccept={(mId, eId, filled) =>
                          void acceptSuggestedEdit(mId, eId, filled)
                        }
                        onReject={rejectSuggestedEdit}
                        onIterate={(mId, eId, fb) => void iterateSuggestedEdit(mId, eId, fb)}
                      />
                    ) : null}
                  </View>
                );
              })}

              {isSending || isUploading ? (
                <View className="flex-row items-center mt-3">
                  <View className="w-7 h-7 rounded-full bg-[#6d28d9] items-center justify-center mr-2">
                    <ActivityIndicator size="small" color="#ffffff" />
                  </View>
                  <View className="bg-white rounded-2xl rounded-tl-sm px-3.5 py-2.5 border border-slate-100">
                    <Text className="font-poppins text-xs text-slate-500">
                      {isUploading ? 'Analyzing your resume...' : 'TACIE is thinking...'}
                    </Text>
                  </View>
                </View>
              ) : null}
            </ScrollView>

            {/* ── Quick Actions + Clean Composer Bar ── */}
            <View className="bg-white border-t border-slate-100 pt-2 pb-3">
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 8 }}
              >
                {quickActions.map((qa) => (
                  <TouchableOpacity
                    key={qa.id}
                    activeOpacity={0.7}
                    className="border border-slate-200 bg-[#f8f9fe] rounded-full px-3 py-1.5 mr-2"
                    onPress={() => handleSend(qa.prompt)}
                  >
                    <Text className="font-poppins-medium text-[11px] text-slate-700">
                      {qa.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View className="flex-row items-center px-4">
                <TouchableOpacity
                  activeOpacity={0.75}
                  onPress={handleUploadResume}
                  className="w-10 h-10 rounded-full bg-[#f8f9fe] border border-slate-200 items-center justify-center mr-2"
                  accessibilityLabel="Attach resume"
                >
                  <MaterialCommunityIcons name="paperclip" size={18} color="#6d28d9" />
                </TouchableOpacity>

                <View className="flex-1 flex-row items-center bg-[#f8f9fe] border border-slate-200 rounded-full px-4 h-11 mr-2">
                  <TextInput
                    className="flex-1 font-poppins text-xs text-slate-900"
                    placeholder="Ask TACIE to improve a bullet or review..."
                    placeholderTextColor="#94a3b8"
                    value={inputText}
                    onChangeText={setInputText}
                    onSubmitEditing={() => handleSend()}
                    returnKeyType="send"
                  />
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={isSending || !inputText.trim()}
                  className={`w-10 h-10 rounded-full items-center justify-center shadow-sm ${
                    isSending || !inputText.trim() ? 'bg-purple-300' : 'bg-[#6d28d9]'
                  }`}
                  onPress={() => handleSend()}
                >
                  <MaterialCommunityIcons name="arrow-up" size={20} color="#ffffff" />
                </TouchableOpacity>
              </View>
            </View>
          </>
        ) : activeTab === 'fixes' ? (
          <FixesTabView
            fixes={fixes}
            headerSubtext={fixesHeaderSubtext}
            onPrimaryAction={(fix) => {
              if (fix.variant === 'verification-note') {
                Alert.alert('Assessment', `Starting ${fix.title}...`);
              } else {
                setActiveTab('editor');
              }
            }}
            onDismiss={dismissFix}
          />
        ) : activeTab === 'versions' ? (
          <VersionsTabView
            versions={driveVersions}
            onCreateNew={createNewDriveVersion}
            onAction={(version, actionLabel) => {
              if (actionLabel === 'Edit') {
                setActiveTab('editor');
              } else if (actionLabel === 'Duplicate') {
                duplicateDriveVersion(version.id);
              } else {
                Alert.alert('Share Resume', `Sharing ${version.title}...`);
              }
            }}
          />
        ) : (
          <RecruiterTabView
            data={recruiterView}
            onDeveloperViewPress={() => setActiveTab('editor')}
          />
        )}
      </KeyboardAvoidingView>

      {/* ── Resume & Chat Switcher Modal ── */}
      <Modal
        visible={showSessionPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSessionPicker(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setShowSessionPicker(false)}
          className="flex-1 bg-black/40 justify-end"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={() => {}}
            className="bg-white rounded-t-3xl p-5 max-h-[70%]"
          >
            <View className="flex-row items-center justify-between mb-3">
              <Text className="font-poppins-bold text-base text-slate-900">
                Your Resumes & Chats
              </Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setShowSessionPicker(false)}
              >
                <MaterialCommunityIcons name="close" size={20} color="#64748b" />
              </TouchableOpacity>
            </View>

            <View className="flex-row gap-2 mb-3">
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setShowSessionPicker(false);
                  handleUploadResume();
                }}
                className="flex-1 bg-[#6d28d9] rounded-xl py-2.5 flex-row items-center justify-center"
              >
                <MaterialCommunityIcons name="file-upload-outline" size={16} color="#ffffff" />
                <Text className="font-poppins-bold text-xs text-white ml-1.5">
                  Upload Resume
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => {
                  setShowSessionPicker(false);
                  void startNewChat();
                }}
                className="flex-1 bg-purple-50 border border-purple-200 rounded-xl py-2.5 flex-row items-center justify-center"
              >
                <MaterialCommunityIcons name="comment-plus-outline" size={16} color="#6d28d9" />
                <Text className="font-poppins-bold text-xs text-[#6d28d9] ml-1.5">
                  New Chat
                </Text>
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              {sessions.length === 0 ? (
                <Text className="font-poppins text-xs text-slate-500 py-4 text-center">
                  No uploaded resumes yet. Upload a PDF or DOCX to get started.
                </Text>
              ) : (
                sessions.map((sess) => {
                  const isSelected = sess.id === conversationId;
                  return (
                    <TouchableOpacity
                      key={sess.id}
                      activeOpacity={0.75}
                      onPress={() => {
                        selectSession(sess.id);
                        setShowSessionPicker(false);
                      }}
                      className={`flex-row items-center justify-between p-3 rounded-2xl mb-2 border ${
                        isSelected
                          ? 'bg-purple-50 border-[#6d28d9]'
                          : 'bg-[#f8f9fe] border-slate-200/70'
                      }`}
                    >
                      <View className="flex-row items-center flex-1 mr-2">
                        <MaterialCommunityIcons
                          name="file-document-outline"
                          size={18}
                          color={isSelected ? '#6d28d9' : '#64748b'}
                        />
                        <View className="ml-2.5 flex-1">
                          <Text
                            className={`text-xs ${
                              isSelected
                                ? 'font-poppins-bold text-[#6d28d9]'
                                : 'font-poppins-semibold text-slate-800'
                            }`}
                            numberOfLines={1}
                          >
                            {sess.fileName}
                          </Text>
                          <Text className="font-poppins text-[10px] text-slate-500">
                            {sess.messageCount} messages
                          </Text>
                        </View>
                      </View>
                      <View className="flex-row items-center gap-2">
                        {typeof sess.atsScore === 'number' ? (
                          <View className="bg-emerald-50 rounded-full px-2.5 py-0.5">
                            <Text className="font-poppins-bold text-[10px] text-emerald-700">
                              ATS {sess.atsScore}
                            </Text>
                          </View>
                        ) : null}
                        <TouchableOpacity
                          activeOpacity={0.75}
                          onPress={() => {
                            setShowSessionPicker(false);
                            void startNewChat(sess.id);
                          }}
                          className="bg-white border border-purple-200 rounded-full px-2.5 py-1 flex-row items-center"
                        >
                          <MaterialCommunityIcons name="comment-plus-outline" size={12} color="#6d28d9" />
                          <Text className="font-poppins-semibold text-[10px] text-[#6d28d9] ml-1">
                            New chat
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}
