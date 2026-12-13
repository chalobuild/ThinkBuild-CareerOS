import { useMemo, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { cssInterop } from 'nativewind';
import type {
  LiveEditorChange,
  ResumeDocumentContent,
  TailoringTarget,
} from '../types/resumeStudio';

cssInterop(LinearGradient, { className: 'style' });

type EditorMode = 'edit' | 'preview';

interface LiveEditorViewProps {
  target: TailoringTarget;
  documentContent: ResumeDocumentContent;
  changes: LiveEditorChange[];
  activeChangeIndex: number;
  isSaving?: boolean;
  onChangeDocumentText: (text: string) => void;
  onSaveDocument: () => void;
  onAcceptChange: (changeId: string) => void;
  onRejectChange: (changeId: string) => void;
  onAcceptCurrent: () => void;
  onRejectCurrent: () => void;
  onAskTacie: () => void;
}

interface ParsedResumeBlock {
  kind: 'name' | 'contact' | 'heading' | 'bullet' | 'paragraph';
  text: string;
}

const KNOWN_HEADING_RE =
  /^(SUMMARY|OBJECTIVE|PROFILE|EDUCATION|SKILLS|TECHNICAL SKILLS|EXPERIENCE|WORK EXPERIENCE|PROJECTS|ACHIEVEMENTS|CERTIFICATIONS|PUBLICATIONS|AWARDS|LEADERSHIP|ACTIVITIES)\s*:?$/i;

function parseDocumentBlocks(rawText: string): ParsedResumeBlock[] {
  const lines = rawText.split(/\r?\n/);
  const blocks: ParsedResumeBlock[] = [];
  let sawName = false;
  let sawFirstHeading = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Handle "[SECTION] content" lines created by quick updates
    const bracketTagMatch = line.match(/^\[([A-Z\s]+)\]\s*(.+)$/);
    if (bracketTagMatch) {
      sawFirstHeading = true;
      blocks.push({ kind: 'heading', text: bracketTagMatch[1].trim() });
      blocks.push({ kind: 'bullet', text: bracketTagMatch[2].trim() });
      continue;
    }

    const isUpperHeading =
      line.length >= 3 &&
      line.length <= 36 &&
      /^[A-Z0-9\s&/]+:?$/.test(line) &&
      /[A-Z]{2,}/.test(line);

    if (KNOWN_HEADING_RE.test(line) || isUpperHeading) {
      sawFirstHeading = true;
      blocks.push({ kind: 'heading', text: line.replace(/:$/, '') });
      continue;
    }

    if (!sawName) {
      sawName = true;
      blocks.push({ kind: 'name', text: line });
      continue;
    }

    if (!sawFirstHeading && blocks.length <= 2) {
      blocks.push({ kind: 'contact', text: line });
      continue;
    }

    if (/^[-•*]\s+/.test(line)) {
      blocks.push({ kind: 'bullet', text: line.replace(/^[-•*]\s+/, '') });
      continue;
    }

    blocks.push({ kind: 'paragraph', text: line });
  }

  return blocks;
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
  isSaving,
  onChangeDocumentText,
  onSaveDocument,
  onAcceptChange,
  onRejectChange,
  onAcceptCurrent,
  onRejectCurrent,
  onAskTacie,
}: LiveEditorViewProps) {
  const [mode, setMode] = useState<EditorMode>('preview');
  const [showChangesDrawer, setShowChangesDrawer] = useState(false);

  const docText = documentContent.fullResumeText ?? '';
  const pendingCount = changes.filter((c) => c.status === 'pending').length;
  const parsedBlocks = useMemo(() => parseDocumentBlocks(docText), [docText]);

  return (
    <View className="flex-1">
      {/* ── Top Doc Toolbar: Edit | Live Preview + Save + AI Changes ── */}
      <View className="mx-4 mb-3 flex-row items-center justify-between gap-2">
        <View className="flex-row bg-[#edeff7] p-1 rounded-xl">
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setMode('edit')}
            className={`flex-row items-center px-3 py-1.5 rounded-lg ${
              mode === 'edit' ? 'bg-white shadow-sm' : ''
            }`}
          >
            <MaterialCommunityIcons
              name="file-document-edit-outline"
              size={14}
              color={mode === 'edit' ? '#6d28d9' : '#64748b'}
            />
            <Text
              className={`ml-1.5 text-xs ${
                mode === 'edit'
                  ? 'font-poppins-bold text-slate-900'
                  : 'font-poppins-medium text-slate-500'
              }`}
            >
              Edit Doc
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setMode('preview')}
            className={`flex-row items-center px-3 py-1.5 rounded-lg ${
              mode === 'preview' ? 'bg-white shadow-sm' : ''
            }`}
          >
            <MaterialCommunityIcons
              name="eye-outline"
              size={14}
              color={mode === 'preview' ? '#6d28d9' : '#64748b'}
            />
            <Text
              className={`ml-1.5 text-xs ${
                mode === 'preview'
                  ? 'font-poppins-bold text-slate-900'
                  : 'font-poppins-medium text-slate-500'
              }`}
            >
              Live Preview
            </Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row items-center gap-1.5">
          {changes.length > 0 ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => setShowChangesDrawer((v) => !v)}
              className="bg-purple-50 border border-purple-200 rounded-xl px-2.5 py-1.5 flex-row items-center"
            >
              <MaterialCommunityIcons name="creation" size={13} color="#6d28d9" />
              <Text className="font-poppins-bold text-[11px] text-[#6d28d9] ml-1">
                {pendingCount > 0 ? `${pendingCount} AI` : `${changes.length}`}
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            activeOpacity={0.8}
            onPress={onSaveDocument}
            disabled={isSaving}
            className="bg-[#6d28d9] rounded-xl px-3 py-1.5 flex-row items-center"
          >
            {isSaving ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <MaterialCommunityIcons name="content-save-outline" size={14} color="#ffffff" />
            )}
            <Text className="font-poppins-bold text-[11px] text-white ml-1">Save</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Optional Collapsible AI Changes Drawer ── */}
        {showChangesDrawer && changes.length > 0 ? (
          <View className="bg-white rounded-2xl border border-purple-200 p-3.5 mb-3 shadow-sm">
            <View className="flex-row items-center justify-between mb-1">
              <Text className="font-poppins-bold text-xs text-slate-900">
                AI Suggestions ({pendingCount} pending)
              </Text>
              <Text className="font-poppins text-[10px] text-slate-500">
                {target.company} · ATS {target.currentAts}→{target.projectedAts}
              </Text>
            </View>
            {changes.map((chg) => (
              <InlineDiffBlock
                key={chg.id}
                change={chg}
                onAccept={() => onAcceptChange(chg.id)}
                onReject={() => onRejectChange(chg.id)}
              />
            ))}
          </View>
        ) : null}

        {mode === 'edit' ? (
          /* ── Full Document Editor (No Rigid Fields) ── */
          <View className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-4 min-h-[460px]">
            <View className="flex-row items-center justify-between pb-2.5 mb-3 border-b border-slate-100">
              <Text className="font-poppins-bold text-xs text-slate-700">
                {documentContent.fileName ?? 'Resume Document'}
              </Text>
              <Text className="font-poppins text-[10px] text-slate-400">
                Freeform doc · switches live to preview
              </Text>
            </View>
            <TextInput
              multiline
              scrollEnabled={false}
              textAlignVertical="top"
              value={docText}
              onChangeText={onChangeDocumentText}
              placeholder="Paste or edit your complete resume here..."
              placeholderTextColor="#94a3b8"
              className="font-poppins text-xs text-slate-800 leading-5 min-h-[400px]"
            />
          </View>
        ) : (
          /* ── Live Formatted Resume Preview Sheet ── */
          <View className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 min-h-[460px]">
            <View className="flex-row items-center justify-between mb-3">
              <View className="bg-emerald-50 rounded-full px-2.5 py-0.5">
                <Text className="font-poppins-bold text-[10px] text-emerald-700">
                  Live Preview · {documentContent.fileName ?? 'Resume'}
                </Text>
              </View>
              <TouchableOpacity activeOpacity={0.7} onPress={() => setMode('edit')}>
                <Text className="font-poppins-semibold text-[11px] text-[#6d28d9]">
                  Edit doc ›
                </Text>
              </TouchableOpacity>
            </View>

            {parsedBlocks.length === 0 ? (
              <Text className="font-poppins text-xs text-slate-400 py-8 text-center">
                No resume content yet. Tap Edit Doc or upload a resume in Chat.
              </Text>
            ) : (
              parsedBlocks.map((block, idx) => {
                if (block.kind === 'name') {
                  return (
                    <Text
                      key={idx}
                      className="font-poppins-bold text-xl text-slate-900 tracking-tight"
                    >
                      {block.text}
                    </Text>
                  );
                }
                if (block.kind === 'contact') {
                  return (
                    <Text
                      key={idx}
                      className="font-poppins text-[11px] text-slate-500 pb-2.5 mb-2 border-b border-slate-100"
                    >
                      {block.text}
                    </Text>
                  );
                }
                if (block.kind === 'heading') {
                  return (
                    <View
                      key={idx}
                      className="mt-3.5 mb-1.5 pb-1 border-b border-purple-100"
                    >
                      <Text className="font-poppins-bold text-[11px] tracking-wider text-[#6d28d9] uppercase">
                        {block.text}
                      </Text>
                    </View>
                  );
                }
                if (block.kind === 'bullet') {
                  return (
                    <View key={idx} className="flex-row items-start mt-1 pl-1">
                      <Text className="font-poppins-bold text-xs text-slate-600 mr-2">•</Text>
                      <Text className="flex-1 font-poppins text-xs text-slate-800 leading-5">
                        {block.text}
                      </Text>
                    </View>
                  );
                }
                return (
                  <Text
                    key={idx}
                    className="font-poppins-medium text-xs text-slate-800 leading-5 mt-1"
                  >
                    {block.text}
                  </Text>
                );
              })
            )}
          </View>
        )}
      </ScrollView>

      {/* ── Bottom Action Bar ── */}
      <View className="bg-white border-t border-slate-100 px-4 pt-2.5 pb-3">
        <View className="flex-row items-center">
          <TouchableOpacity
            activeOpacity={0.7}
            className="flex-row items-center justify-center border border-slate-200 rounded-xl px-3.5 py-2.5 mr-2"
            onPress={onAskTacie}
          >
            <MaterialCommunityIcons name="creation" size={14} color="#0f172a" />
            <Text className="font-poppins-semibold text-xs text-slate-800 ml-1">Ask TACIE</Text>
          </TouchableOpacity>

          {pendingCount > 0 ? (
            <>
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
            </>
          ) : (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setMode((m) => (m === 'edit' ? 'preview' : 'edit'))}
              className="flex-1 items-center justify-center bg-slate-900 rounded-xl py-2.5"
            >
              <Text className="font-poppins-bold text-xs text-white">
                {mode === 'edit' ? 'Switch to Live Preview' : 'Edit Resume Doc'}
              </Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}
