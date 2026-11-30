import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { cssInterop } from 'nativewind';
import type {
  LiveEditorChange,
  ResumeDocumentContent,
  TailoringTarget,
} from '../types/resumeStudio';

cssInterop(LinearGradient, { className: 'style' });

interface LiveEditorViewProps {
  target: TailoringTarget;
  documentContent: ResumeDocumentContent;
  changes: LiveEditorChange[];
  activeChangeIndex: number;
  onAcceptChange: (changeId: string) => void;
  onRejectChange: (changeId: string) => void;
  onAcceptCurrent: () => void;
  onRejectCurrent: () => void;
  onAskTacie: () => void;
}

function InlineDiffBlock({
  change,
  onAccept,
  onReject,
}: {
  change: LiveEditorChange;
  onAccept: () => void;
  onReject: () => void;
}) {
  const isAccepted = change.status === 'accepted';
  const isRejected = change.status === 'rejected';

  if (isRejected) {
    return (
      <View className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-200">
        <Text className="font-poppins text-[10px] text-slate-400 italic">
          Change skipped ({change.sourceLabel})
        </Text>
      </View>
    );
  }

  return (
    <View className="mt-2 flex-row items-center">
      <View className="flex-1 mr-2">
        {change.removedText && !isAccepted ? (
          <View className="bg-red-50 rounded-lg px-2.5 py-1.5 mb-1.5 border-l-2 border-red-400">
            <Text className="font-poppins text-[11px] text-red-700 line-through leading-4">
              {change.removedText}
            </Text>
          </View>
        ) : null}

        <View
          className={`rounded-lg px-2.5 py-2 border-l-2 ${
            isAccepted
              ? 'bg-emerald-50/70 border-emerald-500'
              : 'bg-emerald-50 border-emerald-500'
          }`}
        >
          <Text className="font-poppins-medium text-[11px] text-emerald-900 leading-4">
            {isAccepted ? change.addedText.replace(/^\+\s*/, '') : change.addedText}
          </Text>
          <Text className="font-poppins text-[10px] text-emerald-700/80 mt-1">
            {change.sourceLabel}
            {isAccepted ? ' · Applied' : ''}
          </Text>
        </View>
      </View>

      {!isAccepted ? (
        <View className="flex-row items-center">
          <TouchableOpacity
            activeOpacity={0.8}
            className="w-7 h-7 rounded-full bg-emerald-600 items-center justify-center mr-1.5"
            onPress={onAccept}
          >
            <MaterialCommunityIcons name="check" size={15} color="#ffffff" />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            className="w-7 h-7 rounded-full bg-white border border-slate-300 items-center justify-center"
            onPress={onReject}
          >
            <MaterialCommunityIcons name="close" size={14} color="#475569" />
          </TouchableOpacity>
        </View>
      ) : (
        <View className="w-7 h-7 rounded-full bg-emerald-100 items-center justify-center">
          <MaterialCommunityIcons name="check-all" size={15} color="#059669" />
        </View>
      )}
    </View>
  );
}

export default function LiveEditorView({
  target,
  documentContent,
  changes,
  activeChangeIndex,
  onAcceptChange,
  onRejectChange,
  onAcceptCurrent,
  onRejectCurrent,
  onAskTacie,
}: LiveEditorViewProps) {
  const pendingCount = changes.filter((c) => c.status === 'pending').length;
  const displayIndex = Math.min(activeChangeIndex + 1, changes.length);

  const skillChanges = changes.filter((c) => c.section === 'SKILLS');
  const projectChanges = changes.filter((c) => c.section === 'PROJECTS');

  return (
    <View className="flex-1">
      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Purple Suggestions Banner ── */}
        <LinearGradient
          colors={['#4C1D95', '#6D28D9']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 16, padding: 14 }}
          className="mb-3.5"
        >
          <View className="flex-row items-center justify-between mb-1">
            <View className="flex-row items-center">
              <MaterialCommunityIcons name="creation" size={14} color="#e9d5ff" />
              <Text className="font-poppins-bold text-xs text-white ml-1.5">
                TACIE suggests {changes.length} changes
              </Text>
            </View>
            <View className="bg-white/20 rounded-full px-2.5 py-0.5">
              <Text className="font-poppins-bold text-[10px] text-white">
                {displayIndex} of {changes.length}
              </Text>
            </View>
          </View>
          <Text className="font-poppins text-[11px] text-purple-100 leading-4">
            For {target.company} {target.role} · ATS ({target.company}) {target.currentAts} →{' '}
            {target.projectedAts}. Green is added, red is removed.
          </Text>
        </LinearGradient>

        {/* ── Resume Paper Card ── */}
        <View className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4">
          {/* Candidate Header */}
          <Text className="font-poppins-bold text-lg text-slate-900">
            {documentContent.candidateName}
          </Text>
          <Text className="font-poppins text-[11px] text-slate-500 pb-3 mb-3 border-b border-slate-100">
            {documentContent.contactLine}
          </Text>

          {/* Education */}
          <Text className="font-poppins-bold text-[10px] tracking-wider text-brand uppercase mb-1">
            {documentContent.educationLabel}
          </Text>
          <Text className="font-poppins text-xs text-slate-800 leading-4 mb-3.5">
            {documentContent.educationText}
          </Text>

          {/* Skills */}
          <Text className="font-poppins-bold text-[10px] tracking-wider text-brand uppercase mb-1">
            {documentContent.skillsLabel}
          </Text>
          <Text className="font-poppins text-xs text-slate-700 leading-4">
            {documentContent.skillsBaseText}
          </Text>
          {skillChanges.map((chg) => (
            <InlineDiffBlock
              key={chg.id}
              change={chg}
              onAccept={() => onAcceptChange(chg.id)}
              onReject={() => onRejectChange(chg.id)}
            />
          ))}

          {/* Projects */}
          <Text className="font-poppins-bold text-[10px] tracking-wider text-brand uppercase mt-4 mb-1">
            {documentContent.projectsLabel}
          </Text>
          <Text className="font-poppins-bold text-xs text-slate-900">
            {documentContent.projectTitle}
          </Text>
          {projectChanges.map((chg) => (
            <InlineDiffBlock
              key={chg.id}
              change={chg}
              onAccept={() => onAcceptChange(chg.id)}
              onReject={() => onRejectChange(chg.id)}
            />
          ))}
        </View>
      </ScrollView>

      {/* ── Bottom Action Bar ── */}
      <View className="bg-white border-t border-slate-100 px-4 pt-2.5 pb-3">
        <Text className="font-poppins text-[10px] text-slate-400 text-center mb-2.5">
          {pendingCount > 0
            ? 'Nothing is applied until you accept. You can undo any change.'
            : 'All suggestions reviewed.'}
        </Text>
        <View className="flex-row items-center">
          <TouchableOpacity
            activeOpacity={0.7}
            className="flex-row items-center justify-center border border-slate-200 rounded-xl px-3.5 py-2.5 mr-2"
            onPress={onAskTacie}
          >
            <MaterialCommunityIcons name="creation" size={14} color="#0f172a" />
            <Text className="font-poppins-semibold text-xs text-slate-800 ml-1">Ask</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            className="flex-1 items-center justify-center border border-slate-200 rounded-xl py-2.5 mr-2"
            onPress={onRejectCurrent}
          >
            <Text className="font-poppins-semibold text-xs text-slate-700">Reject</Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.85}
            className="flex-[1.4] items-center justify-center bg-[#6d28d9] rounded-xl py-2.5 shadow-sm"
            onPress={onAcceptCurrent}
          >
            <Text className="font-poppins-bold text-xs text-white">Accept change</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
