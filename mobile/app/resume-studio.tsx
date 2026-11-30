import { useRef, type ComponentRef } from 'react';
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
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useResumeStudioStore } from '../stores/resumeStudioStore';
import type { ResumeStudioTab } from '../types/resumeStudio';
import SuggestionList from '../components/SuggestionList';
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

  const activeTarget = targets.find((t) => t.id === selectedTargetId) ?? targets[0];
  const pendingChangesCount = editorChanges.filter((c) => c.status === 'pending').length;
  const totalSuggestionsCount =
    pendingChangesCount +
    messages.reduce(
      (acc, m) =>
        acc + (m.suggestions?.filter((s) => s.type === 'unverified-gap').length ?? 0),
      0,
    );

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

          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
            onPress={() => router.push('/resume-templates' as any)}
          >
            <MaterialCommunityIcons name="dots-horizontal" size={20} color="#0f172a" />
          </TouchableOpacity>
        </View>

        {/* ── Tailoring Context Card ── */}
        <View className="mx-4 mb-3 bg-white rounded-2xl p-3.5 border border-slate-200/70 shadow-sm flex-row items-center justify-between">
          <TouchableOpacity
            activeOpacity={0.7}
            className="flex-1 mr-3"
            onPress={handleCycleTarget}
          >
            <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-0.5">
              TAILORING FOR
            </Text>
            <View className="flex-row items-center">
              <Text className="font-poppins-bold text-sm text-slate-900 mr-1">
                {activeTarget.company} · {activeTarget.role}
              </Text>
              <MaterialCommunityIcons name="chevron-down" size={16} color="#0f172a" />
            </View>
            <Text className="font-poppins text-[11px] text-slate-500 mt-0.5">
              {activeTarget.interviewNote}
            </Text>
          </TouchableOpacity>

          <View className="items-end">
            <Text className="font-poppins-bold text-[10px] tracking-wider text-slate-400 uppercase mb-0.5">
              {activeTarget.atsLabel}
            </Text>
            <View className="flex-row items-center">
              <Text className="font-poppins-bold text-xl text-brand leading-6">
                {activeTarget.currentAts}
              </Text>
              <Text className="font-poppins text-sm text-slate-400 mx-1">→</Text>
              <Text className="font-poppins-bold text-xl text-emerald-600 leading-6">
                {activeTarget.projectedAts}
              </Text>
            </View>
            <Text className="font-poppins text-[10px] text-slate-400">
              {activeTarget.ifAppliedNote}
            </Text>
          </View>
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
                  </View>
                );
              })}
            </ScrollView>

            {/* ── Bottom Suggestions Summary + Quick Actions + Input Bar ── */}
            <View className="bg-white border-t border-slate-100 pt-2.5 pb-3">
              <View className="mx-4 mb-2.5 bg-[#f8f9fe] border border-slate-200/70 rounded-xl px-3.5 py-2 flex-row items-center justify-between">
                <Text className="font-poppins-semibold text-[11px] text-slate-700">
                  {totalSuggestionsCount} suggestions ready · ATS {activeTarget.currentAts} →{' '}
                  {activeTarget.projectedAts}
                </Text>
                <TouchableOpacity activeOpacity={0.7} onPress={() => setActiveTab('editor')}>
                  <Text className="font-poppins-bold text-[11px] text-brand">Review all ›</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 10 }}
              >
                {quickActions.map((qa) => (
                  <TouchableOpacity
                    key={qa.id}
                    activeOpacity={0.7}
                    className="border border-slate-200 bg-white rounded-full px-3.5 py-1.5 mr-2"
                    onPress={() => handleSend(qa.prompt)}
                  >
                    <Text className="font-poppins-medium text-xs text-slate-700">{qa.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View className="flex-row items-center px-4">
                <View className="flex-1 flex-row items-center bg-[#f8f9fe] border border-slate-200 rounded-full px-4 h-11 mr-2">
                  <TextInput
                    className="flex-1 font-poppins text-xs text-slate-900"
                    placeholder="Ask TACIE about your resume"
                    placeholderTextColor="#94a3b8"
                    value={inputText}
                    onChangeText={setInputText}
                    onSubmitEditing={() => handleSend()}
                    returnKeyType="send"
                  />
                </View>

                <TouchableOpacity
                  activeOpacity={0.8}
                  className="w-10 h-10 rounded-full bg-[#6d28d9] items-center justify-center shadow-sm"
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
    </SafeAreaView>
  );
}
