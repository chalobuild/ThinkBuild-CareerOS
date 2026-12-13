import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { cssInterop } from 'nativewind';
import { useState } from 'react';
import {
  Alert,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApplicationStore } from '../stores/applicationStore';
import type {
  OffCampusRoleType,
  OffCampusSubmissionType,
} from '../types/application';

cssInterop(SafeAreaView, { className: 'style' });

const SUBMISSION_TYPES: OffCampusSubmissionType[] = [
  'Applied Off-Campus',
  'Share Job Lead',
  'Offer Received',
];

const ROLE_TYPES: OffCampusRoleType[] = ['Full-Time', 'Internship'];

export default function OffCampusAddScreen() {
  const router = useRouter();
  const rewardPoints = useApplicationStore((s) => s.rewardPoints);
  const addOffCampusApplication = useApplicationStore(
    (s) => s.addOffCampusApplication
  );

  const [submissionType, setSubmissionType] =
    useState<OffCampusSubmissionType>('Applied Off-Campus');
  const [roleType, setRoleType] = useState<OffCampusRoleType>('Internship');
  const [companyName, setCompanyName] = useState('');
  const [roleTitle, setRoleTitle] = useState('');
  const [compensation, setCompensation] = useState('');
  const [jobUrl, setJobUrl] = useState('');
  const [hasProof, setHasProof] = useState(true);
  const [proofReference, setProofReference] = useState('');

  const estimatedReward = 50 + (hasProof ? 25 : 0);

  const handleSubmit = async () => {
    if (!companyName.trim()) {
      Alert.alert('Missing company', 'Please enter the company name.');
      return;
    }
    if (!roleTitle.trim()) {
      Alert.alert('Missing role', 'Please enter the role title.');
      return;
    }
    if (!jobUrl.trim()) {
      Alert.alert(
        'Missing link',
        'Please paste the off-campus job or application link.'
      );
      return;
    }

    const earned = await addOffCampusApplication({
      companyName,
      roleTitle,
      roleType,
      submissionType,
      compensation,
      jobUrl,
      hasProof,
      proofReference,
    });

    Alert.alert(
      `+${earned} Placement Points Earned!`,
      `${companyName.trim()} (${roleTitle.trim()}) has been added to your Applications and sent to SITRC T&P for verification.`,
      [{ text: 'View Applications', onPress: () => router.back() }]
    );
  };

  return (
    <SafeAreaView
      className="flex-1 bg-[#f8f9fe]"
      edges={['top', 'left', 'right', 'bottom']}
    >
      {/* ── Top Bar ── */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-white border-b border-slate-100">
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => router.back()}
          className="flex-row items-center"
        >
          <MaterialCommunityIcons name="arrow-left" size={20} color="#0f172a" />
          <Text className="font-poppins-semibold text-sm text-slate-800 ml-1.5">
            Back
          </Text>
        </TouchableOpacity>

        <Text className="font-poppins-bold text-sm text-slate-900">
          Add Off-Campus Job
        </Text>

        <View className="bg-amber-100 rounded-full px-2.5 py-1 flex-row items-center">
          <MaterialCommunityIcons name="star-circle" size={14} color="#b45309" />
          <Text className="font-poppins-bold text-[11px] text-amber-800 ml-1">
            {rewardPoints} pts
          </Text>
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 16, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Rewards Info Card ── */}
        <View className="bg-[#f5f3ff] border border-purple-200/80 rounded-2xl p-4 mb-5">
          <View className="flex-row items-center mb-1.5">
            <View className="w-8 h-8 rounded-xl bg-[#6d28d9] items-center justify-center mr-2.5">
              <MaterialCommunityIcons name="trophy-outline" size={16} color="#ffffff" />
            </View>
            <View className="flex-1">
              <Text className="font-poppins-bold text-sm text-slate-900">
                Earn +{estimatedReward} Placement Points
              </Text>
              <Text className="font-poppins-medium text-[11px] text-[#6d28d9]">
                Off-campus contributor reward
              </Text>
            </View>
          </View>

          <Text className="font-poppins text-xs text-slate-600 leading-5 mt-1">
            Log an off-campus application, share a verified opening, or report an
            offer. Once verified by SITRC T&amp;P, points unlock priority mock
            interviews and profile badges.
          </Text>

          <View className="flex-row flex-wrap gap-2 mt-3">
            <View className="bg-white border border-purple-200 rounded-full px-3 py-1">
              <Text className="font-poppins-semibold text-[10px] text-[#6d28d9]">
                +50 pts Submission
              </Text>
            </View>
            <View className="bg-emerald-100 rounded-full px-3 py-1">
              <Text className="font-poppins-semibold text-[10px] text-emerald-700">
                +25 pts Proof / Offer Bonus
              </Text>
            </View>
          </View>
        </View>

        {/* ── Submission Type ── */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-2">
          Submission Type
        </Text>
        <View className="flex-row flex-wrap gap-2 mb-4">
          {SUBMISSION_TYPES.map((type) => {
            const isSelected = type === submissionType;
            return (
              <TouchableOpacity
                key={type}
                activeOpacity={0.8}
                onPress={() => setSubmissionType(type)}
                className={`px-3.5 py-2 rounded-xl border ${
                  isSelected
                    ? 'bg-[#6d28d9] border-[#6d28d9]'
                    : 'bg-white border-slate-200'
                }`}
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

        {/* ── Role Type ── */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-2">
          Position Type
        </Text>
        <View className="flex-row gap-2 mb-4">
          {ROLE_TYPES.map((type) => {
            const isSelected = type === roleType;
            return (
              <TouchableOpacity
                key={type}
                activeOpacity={0.8}
                onPress={() => setRoleType(type)}
                className={`flex-1 py-2.5 rounded-xl border items-center ${
                  isSelected
                    ? 'bg-purple-50 border-[#6d28d9]'
                    : 'bg-white border-slate-200'
                }`}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    isSelected ? 'text-[#6d28d9]' : 'text-slate-600'
                  }`}
                >
                  {type}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Company Name ── */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-1.5">
          Company Name
        </Text>
        <View className="bg-white border border-slate-200 rounded-xl px-3.5 h-11 justify-center mb-3.5">
          <TextInput
            value={companyName}
            onChangeText={setCompanyName}
            placeholder="e.g. Razorpay, Zepto, Stripe"
            placeholderTextColor="#94a3b8"
            className="font-poppins text-xs text-slate-900"
          />
        </View>

        {/* ── Role Title ── */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-1.5">
          Role Title
        </Text>
        <View className="bg-white border border-slate-200 rounded-xl px-3.5 h-11 justify-center mb-3.5">
          <TextInput
            value={roleTitle}
            onChangeText={setRoleTitle}
            placeholder="e.g. Backend Engineer Intern"
            placeholderTextColor="#94a3b8"
            className="font-poppins text-xs text-slate-900"
          />
        </View>

        {/* ── Compensation (Optional) ── */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-1.5">
          Stipend / CTC (Optional)
        </Text>
        <View className="bg-white border border-slate-200 rounded-xl px-3.5 h-11 justify-center mb-3.5">
          <TextInput
            value={compensation}
            onChangeText={setCompensation}
            placeholder="e.g. ₹60,000/mo or ₹14 LPA"
            placeholderTextColor="#94a3b8"
            className="font-poppins text-xs text-slate-900"
          />
        </View>

        {/* ── Application / Job Link ── */}
        <Text className="font-poppins-bold text-xs text-slate-700 mb-1.5">
          Job / Application Link
        </Text>
        <View className="bg-white border border-slate-200 rounded-xl px-3.5 h-11 justify-center mb-4">
          <TextInput
            value={jobUrl}
            onChangeText={setJobUrl}
            placeholder="https://careers.company.com/jobs/..."
            placeholderTextColor="#94a3b8"
            autoCapitalize="none"
            keyboardType="url"
            className="font-poppins text-xs text-slate-900"
          />
        </View>

        {/* ── Proof Bonus Card ── */}
        <View className="bg-white border border-slate-200 rounded-2xl p-4 mb-2">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="font-poppins-bold text-xs text-slate-900">
                Attach confirmation / offer proof (+25 pts)
              </Text>
              <Text className="font-poppins text-[11px] text-slate-500 mt-0.5">
                Include an application ID or confirmation reference for faster
                TPO approval.
              </Text>
            </View>
            <Switch
              value={hasProof}
              onValueChange={setHasProof}
              trackColor={{ false: '#cbd5e1', true: '#6d28d9' }}
              thumbColor="#ffffff"
            />
          </View>

          {hasProof ? (
            <View className="bg-slate-50 border border-slate-200 rounded-xl px-3 h-10 justify-center mt-3">
              <TextInput
                value={proofReference}
                onChangeText={setProofReference}
                placeholder="Application ID, email ref, or referral note"
                placeholderTextColor="#94a3b8"
                className="font-poppins text-xs text-slate-900"
              />
            </View>
          ) : null}
        </View>
      </ScrollView>

      {/* ── Sticky Bottom CTA ── */}
      <View className="bg-white border-t border-slate-100 px-4 pt-3 pb-4">
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={handleSubmit}
          className="bg-[#6d28d9] rounded-2xl py-3.5 items-center"
        >
          <Text className="font-poppins-bold text-xs text-white">
            Submit &amp; Claim +{estimatedReward} pts
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
