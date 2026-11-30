import {
  Alert,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useOpportunitiesStore } from '../stores/opportunitiesStore';

export default function JobsShareScreen() {
  const router = useRouter();

  const shareBannerText = useOpportunitiesStore((s) => s.shareBannerText);
  const shareRoleTypes = useOpportunitiesStore((s) => s.shareRoleTypes);
  const shareRoleType = useOpportunitiesStore((s) => s.shareRoleType);
  const setShareRoleType = useOpportunitiesStore((s) => s.setShareRoleType);
  const shareCompanyTitle = useOpportunitiesStore((s) => s.shareCompanyTitle);
  const setShareCompanyTitle = useOpportunitiesStore((s) => s.setShareCompanyTitle);
  const shareApplicationLink = useOpportunitiesStore((s) => s.shareApplicationLink);
  const setShareApplicationLink = useOpportunitiesStore((s) => s.setShareApplicationLink);
  const submitSharedOpportunity = useOpportunitiesStore((s) => s.submitSharedOpportunity);

  const handleSubmit = () => {
    if (!shareCompanyTitle.trim()) {
      Alert.alert('Missing Title', 'Please enter a company and role title.');
      return;
    }
    submitSharedOpportunity();
    Alert.alert('Submitted', 'Opportunity submitted for TPO verification.', [
      { text: 'OK', onPress: () => router.back() },
    ]);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right', 'bottom']}>
      {/* ── Header ── */}
      <View className="flex-row items-center justify-between px-4 pt-2 pb-3 bg-white border-b border-slate-100">
        <TouchableOpacity
          activeOpacity={0.7}
          className="flex-row items-center"
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color="#0f172a" />
          <Text className="font-poppins-semibold text-sm text-slate-800 ml-1.5">
            Cancel
          </Text>
        </TouchableOpacity>

        <Text className="font-poppins-bold text-sm text-slate-900">
          Share Opportunity
        </Text>

        <View className="w-14" />
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 18, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Info Banner */}
        <View className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5 mb-5">
          <Text className="font-poppins text-xs text-brand leading-5">
            {shareBannerText}
          </Text>
        </View>

        {/* Role Type */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-2.5">
          Role Type
        </Text>
        <View className="flex-row flex-wrap mb-5">
          {shareRoleTypes.map((type) => {
            const isSelected = type === shareRoleType;
            return (
              <TouchableOpacity
                key={type}
                activeOpacity={0.75}
                className={`mr-2 mb-2 px-4 py-2 rounded-xl border ${
                  isSelected
                    ? 'bg-[#6d28d9] border-[#6d28d9]'
                    : 'bg-white border-slate-200'
                }`}
                onPress={() => setShareRoleType(type)}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    isSelected ? 'text-white' : 'text-slate-700'
                  }`}
                >
                  {type}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Company & Role Title */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-2">
          Company &amp; Role Title
        </Text>
        <View className="bg-white border border-slate-200 rounded-xl px-3.5 h-11 justify-center mb-4">
          <TextInput
            className="font-poppins text-xs text-slate-900"
            placeholder="e.g. Razorpay • Backend Intern"
            placeholderTextColor="#94a3b8"
            value={shareCompanyTitle}
            onChangeText={setShareCompanyTitle}
          />
        </View>

        {/* Application Link */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-2">
          Application Link
        </Text>
        <View className="bg-white border border-slate-200 rounded-xl px-3.5 h-11 justify-center">
          <TextInput
            className="font-poppins text-xs text-slate-900"
            placeholder="https://careers.company.com/..."
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
            keyboardType="url"
            value={shareApplicationLink}
            onChangeText={setShareApplicationLink}
          />
        </View>
      </ScrollView>

      {/* Bottom Sticky CTA */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4">
        <TouchableOpacity
          activeOpacity={0.85}
          className="bg-[#0f172a] rounded-2xl py-3.5 items-center shadow-sm"
          onPress={handleSubmit}
        >
          <Text className="font-poppins-bold text-xs text-white">
            Submit for TPO Verification
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
