import { useMemo, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { ChatSuggestedEdit } from '../types/resumeStudio';

interface SuggestedEditListProps {
  edits: ChatSuggestedEdit[];
  messageId: string;
  onToggleReview: (messageId: string, editId: string) => void;
  onAccept: (messageId: string, editId: string, filledProposedText?: string) => void;
  onReject: (messageId: string, editId: string) => void;
  onIterate: (messageId: string, editId: string, feedback: string) => void;
}

interface PlaceholderToken {
  raw: string;
  label: string;
  hint: string;
}

function inferFieldNameFromContext(text: string, raw: string, cleaned: string): string {
  const idx = text.indexOf(raw);
  const before = idx >= 0 ? text.slice(Math.max(0, idx - 40), idx).toLowerCase() : '';
  const after = idx >= 0 ? text.slice(idx + raw.length, idx + raw.length + 35).toLowerCase() : '';

  if (/tenant/i.test(after) || /tenant/i.test(before)) return 'Number of tenants';
  if (/user/i.test(after) || /user/i.test(before)) return 'Number of users';
  if (/accurac/i.test(after) || /accurac/i.test(before)) return 'Accuracy (%)';
  if (/latenc/i.test(before) || /response/i.test(before)) return 'Latency / response time';
  if (/second|ms|minute|hour|time|in\s*$/i.test(cleaned + ' ' + before)) {
    return 'Processing time';
  }
  if (/req|qps|rps|throughput/i.test(after + ' ' + before)) return 'Throughput (req/sec)';
  if (/%|percent|reduc|improv|boost/i.test(cleaned + ' ' + before + ' ' + after)) {
    return 'Percentage improvement (%)';
  }
  return 'Metric field value';
}

function extractPlaceholders(text: string): PlaceholderToken[] {
  const matches = text.match(/\[[^\]]+\]/g) ?? [];
  const seen = new Set<string>();
  const result: PlaceholderToken[] = [];
  for (const raw of matches) {
    if (seen.has(raw)) continue;
    seen.add(raw);
    const cleaned = raw
      .slice(1, -1)
      .replace(/^(field|add\s*metric|metric|insert|your)\s*:\s*/i, '')
      .trim();

    const looksLikeBareNumber =
      /^[\d.,\-\s+%]+(\s*(seconds?|secs?|ms|minutes?|mins?|hours?|hrs?|x|%|users?|tenants?))?$/i.test(
        cleaned,
      );

    if (!cleaned || looksLikeBareNumber) {
      const inferred = inferFieldNameFromContext(text, raw, cleaned);
      result.push({
        raw,
        label: inferred,
        hint: cleaned ? `e.g. ${cleaned}` : `Enter ${inferred.toLowerCase()}`,
      });
    } else {
      result.push({
        raw,
        label: cleaned,
        hint: `Enter ${cleaned.toLowerCase()}`,
      });
    }
  }
  return result;
}

function resolvePlaceholders(
  text: string,
  values: Record<string, string>,
): string {
  let out = text;
  for (const [raw, val] of Object.entries(values)) {
    const trimmed = val.trim();
    if (trimmed) {
      out = out.split(raw).join(trimmed);
    }
  }
  return out;
}

function SuggestedEditCard({
  edit,
  onToggleReview,
  onAccept,
  onReject,
  onIterate,
}: {
  edit: ChatSuggestedEdit;
  onToggleReview: () => void;
  onAccept: (filledProposedText?: string) => void;
  onReject: () => void;
  onIterate: (feedback: string) => void;
}) {
  const [showIterateInput, setShowIterateInput] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [metricValues, setMetricValues] = useState<Record<string, string>>({});

  const placeholders = useMemo(
    () => extractPlaceholders(edit.proposedText),
    [edit.proposedText],
  );
  const resolvedText = useMemo(
    () => resolvePlaceholders(edit.proposedText, metricValues),
    [edit.proposedText, metricValues],
  );
  const hasUnfilledMetrics = placeholders.some((p) => !(metricValues[p.raw] ?? '').trim());

  if (edit.status === 'accepted') {
    return (
      <View className="bg-emerald-50/80 rounded-2xl border border-emerald-200 px-3.5 py-2.5 mt-2 ml-9">
        <View className="flex-row items-center justify-between mb-1">
          <View className="flex-row items-center">
            <MaterialCommunityIcons name="check-circle" size={14} color="#059669" />
            <Text className="font-poppins-bold text-[11px] text-emerald-800 ml-1.5">
              Applied to {edit.section}
            </Text>
          </View>
        </View>
        <Text className="font-poppins text-[11px] text-emerald-900 leading-4">
          {edit.proposedText}
        </Text>
      </View>
    );
  }

  if (edit.status === 'rejected') {
    return (
      <View className="bg-slate-50 rounded-xl border border-slate-200/80 px-3 py-2 mt-2 ml-9">
        <Text className="font-poppins text-[11px] text-slate-400">
          Skipped · {edit.title} ({edit.section})
        </Text>
      </View>
    );
  }

  const isReviewing = edit.status === 'reviewing';

  const handleSubmitIterate = () => {
    if (!feedback.trim() || edit.isIterating) return;
    onIterate(feedback.trim());
    setFeedback('');
    setShowIterateInput(false);
  };

  return (
    <View className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-3.5 mt-2.5 ml-9">
      {/* Header */}
      <View className="flex-row items-center justify-between mb-1">
        <Text className="font-poppins-bold text-xs text-slate-900 flex-1 mr-2">
          {edit.title}
        </Text>
        <View className="bg-purple-50 rounded-full px-2.5 py-0.5">
          <Text className="font-poppins-bold text-[10px] text-[#6d28d9]">
            {edit.section}
          </Text>
        </View>
      </View>

      {edit.reason ? (
        <Text className="font-poppins text-[11px] text-slate-500 leading-4 mb-2.5">
          {edit.reason}
        </Text>
      ) : null}

      {!isReviewing ? (
        <View>
          <View className="bg-slate-50 rounded-xl px-3 py-2 mb-2.5">
            <Text className="font-poppins text-[11px] text-slate-700 leading-4" numberOfLines={3}>
              {edit.proposedText}
            </Text>
          </View>

          {placeholders.length > 0 ? (
            <View className="flex-row items-center mb-2.5">
              <MaterialCommunityIcons name="chart-line" size={13} color="#d97706" />
              <Text className="font-poppins-medium text-[11px] text-amber-700 ml-1">
                Needs your metric: {placeholders.map((p) => p.label).join(', ')}
              </Text>
            </View>
          ) : null}

          <View className="flex-row items-center">
            <TouchableOpacity
              activeOpacity={0.8}
              className="bg-[#6d28d9] rounded-xl px-3.5 py-2 mr-2 flex-row items-center"
              onPress={onToggleReview}
            >
              <MaterialCommunityIcons name="file-compare" size={14} color="#ffffff" />
              <Text className="font-poppins-bold text-xs text-white ml-1.5">
                {placeholders.length > 0 ? 'Add metric & apply' : 'Apply recommendation'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              className="bg-slate-100 rounded-xl px-3 py-2"
              onPress={onReject}
            >
              <Text className="font-poppins-semibold text-xs text-slate-600">Skip</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <View>
          {/* Where */}
          <View className="flex-row items-center justify-between mb-2">
            <Text className="font-poppins-semibold text-[10px] text-slate-500 uppercase tracking-wider">
              {edit.section} · {edit.action}
            </Text>
            <TouchableOpacity activeOpacity={0.7} onPress={onToggleReview}>
              <Text className="font-poppins-medium text-[11px] text-slate-400">Collapse</Text>
            </TouchableOpacity>
          </View>

          {/* Diff: Remove */}
          {edit.originalText ? (
            <View className="bg-red-50/90 rounded-xl px-3 py-2 mb-2 border-l-[3px] border-red-400">
              <Text className="font-poppins-bold text-[10px] text-red-700 mb-0.5">
                REMOVE
              </Text>
              <Text className="font-poppins text-[11px] text-red-700 line-through leading-4">
                {edit.originalText}
              </Text>
            </View>
          ) : null}

          {/* Diff: Replace / Add (Live updated with filled metrics) */}
          <View className="bg-emerald-50/90 rounded-xl px-3 py-2 mb-2.5 border-l-[3px] border-emerald-500">
            <Text className="font-poppins-bold text-[10px] text-emerald-700 mb-0.5">
              {edit.originalText ? 'REPLACE WITH' : 'ADD'}
            </Text>
            <Text className="font-poppins-medium text-[11px] text-emerald-900 leading-4">
              {resolvedText}
            </Text>
          </View>

          {/* Metric Placeholder Inputs */}
          {placeholders.length > 0 ? (
            <View className="bg-amber-50/70 border border-amber-200 rounded-xl p-2.5 mb-3">
              <Text className="font-poppins-bold text-[11px] text-amber-900 mb-1.5">
                Enter your real metric to fill the placeholder:
              </Text>
              {placeholders.map((p) => (
                <View key={p.raw} className="mt-1.5">
                  <Text className="font-poppins-medium text-[11px] text-amber-800 mb-1">
                    {p.label}
                  </Text>
                  <TextInput
                    className="bg-white border border-amber-300 rounded-lg px-3 py-1.5 font-poppins text-xs text-slate-900"
                    placeholder={p.hint}
                    placeholderTextColor="#94a3b8"
                    value={metricValues[p.raw] ?? ''}
                    onChangeText={(val) =>
                      setMetricValues((prev) => ({ ...prev, [p.raw]: val }))
                    }
                  />
                </View>
              ))}
            </View>
          ) : null}

          {/* Action Row */}
          <View className="flex-row items-center flex-wrap gap-2">
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={hasUnfilledMetrics}
              className={`rounded-xl px-3.5 py-2 flex-row items-center ${
                hasUnfilledMetrics ? 'bg-emerald-300' : 'bg-emerald-600'
              }`}
              onPress={() => onAccept(resolvedText)}
            >
              <MaterialCommunityIcons name="check" size={14} color="#ffffff" />
              <Text className="font-poppins-bold text-xs text-white ml-1">Accept</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              className="bg-white border border-red-200 rounded-xl px-3.5 py-2 flex-row items-center"
              onPress={onReject}
            >
              <MaterialCommunityIcons name="close" size={14} color="#dc2626" />
              <Text className="font-poppins-semibold text-xs text-red-600 ml-1">Reject</Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.75}
              className="bg-purple-50 border border-purple-200 rounded-xl px-3.5 py-2 flex-row items-center"
              onPress={() => setShowIterateInput((prev) => !prev)}
              disabled={edit.isIterating}
            >
              {edit.isIterating ? (
                <ActivityIndicator size="small" color="#6d28d9" />
              ) : (
                <MaterialCommunityIcons name="refresh" size={14} color="#6d28d9" />
              )}
              <Text className="font-poppins-semibold text-xs text-[#6d28d9] ml-1">
                Iterate
              </Text>
            </TouchableOpacity>
          </View>

          {/* Inline Iterate Feedback Box */}
          {showIterateInput ? (
            <View className="mt-2.5 pt-2.5 border-t border-slate-100 flex-row items-center">
              <TextInput
                className="flex-1 bg-[#f8f9fe] border border-slate-200 rounded-xl px-3 py-2 font-poppins text-xs text-slate-900 mr-2"
                placeholder="Tell TACIE how to adjust this..."
                placeholderTextColor="#94a3b8"
                value={feedback}
                onChangeText={setFeedback}
                onSubmitEditing={handleSubmitIterate}
                returnKeyType="send"
              />
              <TouchableOpacity
                activeOpacity={0.8}
                className="bg-[#6d28d9] rounded-xl px-3 py-2"
                onPress={handleSubmitIterate}
                disabled={edit.isIterating || !feedback.trim()}
              >
                <Text className="font-poppins-bold text-xs text-white">Send</Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </View>
      )}
    </View>
  );
}

export default function SuggestedEditList({
  edits,
  messageId,
  onToggleReview,
  onAccept,
  onReject,
  onIterate,
}: SuggestedEditListProps) {
  return (
    <View>
      {edits.map((edit) => (
        <SuggestedEditCard
          key={edit.id}
          edit={edit}
          onToggleReview={() => onToggleReview(messageId, edit.id)}
          onAccept={(filled) => onAccept(messageId, edit.id, filled)}
          onReject={() => onReject(messageId, edit.id)}
          onIterate={(feedback) => onIterate(messageId, edit.id, feedback)}
        />
      ))}
    </View>
  );
}
