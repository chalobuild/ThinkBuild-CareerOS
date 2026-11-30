import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, TouchableOpacity, View } from 'react-native';
import type {
  Suggestion,
  UnverifiedGapSuggestion,
  VerifiedImprovementSuggestion,
} from '../types/resumeStudio';

interface SuggestionListProps {
  suggestions: Suggestion[];
  messageId: string;
  onReviewInEditor: (linkedChangeId: string) => void;
  onSkip: (messageId: string, suggestionId: string) => void;
  onTakeAssessment: (suggestion: UnverifiedGapSuggestion) => void;
}

function VerifiedImprovementCard({
  suggestion,
  onReviewInEditor,
  onSkip,
}: {
  suggestion: VerifiedImprovementSuggestion;
  onReviewInEditor: () => void;
  onSkip: () => void;
}) {
  return (
    <View className="bg-white rounded-2xl border border-purple-200 shadow-sm p-4 mt-3 ml-9">
      {/* Title + +3 ATS Pill */}
      <View className="flex-row items-center justify-between mb-2.5">
        <Text className="font-poppins-bold text-sm text-slate-900 flex-1 mr-2">
          {suggestion.title}
        </Text>
        <View className="bg-emerald-50 rounded-full px-2.5 py-0.5">
          <Text className="font-poppins-bold text-[11px] text-emerald-700">
            {suggestion.atsBadge}
          </Text>
        </View>
      </View>

      {/* Green Diff Box */}
      <View className="bg-emerald-50 rounded-xl px-3 py-2.5 mb-2.5 border-l-[3px] border-emerald-500">
        <Text className="font-poppins-medium text-xs text-emerald-800 leading-4">
          {suggestion.addedText}
        </Text>
      </View>

      {/* Verified Shield Reason */}
      <View className="flex-row items-start mb-3.5">
        <MaterialCommunityIcons
          name="shield-check-outline"
          size={14}
          color="#10b981"
          style={{ marginTop: 2 }}
        />
        <Text className="font-poppins text-[11px] text-slate-500 ml-1.5 flex-1 leading-4">
          {suggestion.verifiedReason}
        </Text>
      </View>

      {/* Buttons */}
      <View className="flex-row items-center">
        <TouchableOpacity
          activeOpacity={0.8}
          className="bg-[#6d28d9] rounded-xl px-4 py-2.5 mr-2.5"
          onPress={onReviewInEditor}
        >
          <Text className="font-poppins-bold text-xs text-white">
            {suggestion.primaryLabel}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.7}
          className="bg-white border border-slate-200 rounded-xl px-4 py-2.5"
          onPress={onSkip}
        >
          <Text className="font-poppins-semibold text-xs text-slate-700">
            {suggestion.secondaryLabel}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function UnverifiedGapCard({
  suggestion,
  onTakeAssessment,
}: {
  suggestion: UnverifiedGapSuggestion;
  onTakeAssessment: () => void;
}) {
  return (
    <View className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-4 mt-3 ml-9">
      {/* Title + Not Verified Pill */}
      <View className="flex-row items-start justify-between mb-2">
        <Text className="font-poppins-bold text-sm text-slate-900 flex-1 mr-2 leading-5">
          {suggestion.title}
        </Text>
        <View className="bg-amber-50 rounded-full px-2.5 py-0.5">
          <Text className="font-poppins-semibold text-[10px] text-amber-700">
            {suggestion.statusBadge}
          </Text>
        </View>
      </View>

      <Text className="font-poppins text-xs text-slate-500 leading-4 mb-3">
        {suggestion.description}
      </Text>

      <TouchableOpacity
        activeOpacity={0.75}
        className="self-start bg-white border border-slate-300 rounded-xl px-4 py-2"
        onPress={onTakeAssessment}
      >
        <Text className="font-poppins-semibold text-xs text-slate-800">
          {suggestion.actionLabel}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export default function SuggestionList({
  suggestions,
  messageId,
  onReviewInEditor,
  onSkip,
  onTakeAssessment,
}: SuggestionListProps) {
  return (
    <View>
      {suggestions.map((suggestion) => {
        if (suggestion.type === 'verified-improvement') {
          return (
            <VerifiedImprovementCard
              key={suggestion.id}
              suggestion={suggestion}
              onReviewInEditor={() => onReviewInEditor(suggestion.linkedChangeId)}
              onSkip={() => onSkip(messageId, suggestion.id)}
            />
          );
        }

        return (
          <UnverifiedGapCard
            key={suggestion.id}
            suggestion={suggestion}
            onTakeAssessment={() => onTakeAssessment(suggestion)}
          />
        );
      })}
    </View>
  );
}
