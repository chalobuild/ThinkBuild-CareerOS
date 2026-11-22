import { useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Image,
  ImageSourcePropType,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export interface InterviewRoundCardProps {
  companyName?: string;
  role?: string;
  location?: string;
  roundBadge?: string;
  oaScore?: string;
  oaStatus?: string;
  nextSlot?: string;
  companyLogo?: ImageSourcePropType | string;
  onPressPrepare?: () => void;
  onPressTimeline?: () => void;
}

export default function InterviewRoundCard({
  companyName = 'Amazon',
  role = 'SDE Intern',
  location = 'Bangalore /',
  roundBadge = 'Interview Round 1',
  oaScore = '94%',
  oaStatus = '(Cleared)',
  nextSlot = 'Tomorrow, 11:00 AM',
  companyLogo,
  onPressPrepare,
  onPressTimeline,
}: InterviewRoundCardProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <View className="w-full bg-white rounded-[24px] p-4.5 border border-slate-100 shadow-sm shadow-slate-200/50">
      {/* Top Company & Round Header */}
      <View className="flex-row items-center justify-between mb-3.5">
        <View className="flex-row items-center flex-1 mr-2">
          {/* Company Logo Tile */}
          <View className="w-12 h-12 rounded-2xl bg-[#f8f9fe] border border-purple-100/70 items-center justify-center p-1.5 mr-3">
            {!imgError ? (
              <Image
                source={
                  companyLogo
                    ? typeof companyLogo === 'string'
                      ? { uri: companyLogo }
                      : companyLogo
                    : {
                        uri: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/a9/Amazon_logo.svg/320px-Amazon_logo.svg.png',
                      }
                }
                className="w-8 h-5"
                resizeMode="contain"
                onError={() => setImgError(true)}
              />
            ) : (
              <MaterialCommunityIcons name="domain" size={24} color="#6d28d9" />
            )}
          </View>

          {/* Company Name & Role */}
          <View className="flex-1">
            <Text
              className="font-poppins-bold text-[17px] leading-6 text-slate-900"
              numberOfLines={1}
            >
              {companyName}
            </Text>
            <Text
              className="font-poppins-medium text-xs leading-4 text-slate-500 mt-0.5"
              numberOfLines={1}
            >
              {role} {location ? `• ${location}` : ''}
            </Text>
          </View>
        </View>

        {/* Round Badge */}
        <View className="bg-[#f3e8ff] border border-purple-200/60 rounded-full px-3 py-1.5 self-start">
          <Text className="font-poppins-semibold text-xs leading-4 text-[#7c3aed]">
            {roundBadge}
          </Text>
        </View>
      </View>

      {/* Middle Stats Card */}
      <View className="bg-[#f8f7ff] border border-purple-100/80 rounded-2xl p-3.5 mb-3.5 flex-row items-center justify-between">
        {/* OA Score Column */}
        <View className="flex-1 mr-2">
          <Text className="font-poppins text-xs leading-4 text-slate-500 mb-1">
            OA Score
          </Text>
          <Text className="font-poppins-bold text-sm leading-5 text-slate-900">
            {oaScore}{' '}
            <Text className="font-poppins-semibold text-[#7c3aed]">
              {oaStatus}
            </Text>
          </Text>
        </View>

        {/* Next Slot Column */}
        <View className="items-end">
          <Text className="font-poppins text-xs leading-4 text-slate-500 mb-1">
            Next Slot
          </Text>
          <Text className="font-poppins-semibold text-sm leading-5 text-[#7c3aed]">
            {nextSlot}
          </Text>
        </View>
      </View>

      {/* Bottom Action Buttons Row */}
      <View className="flex-row items-center">
        {/* Prepare with TACIE Primary Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          className="flex-1 h-11 bg-[#6d28d9] rounded-2xl flex-row items-center justify-center mr-2.5 shadow-sm"
          onPress={onPressPrepare}
        >
          <MaterialCommunityIcons
            name="head-cog-outline"
            size={18}
            color="#ffffff"
            style={{ marginRight: 6 }}
          />
          <Text className="font-poppins-bold text-[13.5px] text-white">
            Prepare with TACIE
          </Text>
        </TouchableOpacity>

        {/* Timeline Secondary Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          className="h-11 px-4 bg-[#f3e8ff] rounded-2xl flex-row items-center justify-center"
          onPress={onPressTimeline}
        >
          <MaterialCommunityIcons
            name="chart-line-variant"
            size={16}
            color="#6d28d9"
            style={{ marginRight: 6 }}
          />
          <Text className="font-poppins-semibold text-[13.5px] text-[#6d28d9]">
            Timeline
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
