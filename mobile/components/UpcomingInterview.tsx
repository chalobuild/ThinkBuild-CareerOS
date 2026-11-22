import { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Image,
  ImageSourcePropType,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { cssInterop } from 'nativewind';

cssInterop(LinearGradient, { className: 'style' });

export interface UpcomingInterviewProps {
  badgeText?: string;
  time?: string;
  companyName?: string;
  role?: string;
  round?: string;
  details?: string;
  buttonText?: string;
  companyLogo?: ImageSourcePropType | string;
  onPressPrep?: () => void;
  onPressJoinMeeting?: () => void;
}

export default function UpcomingInterview({
  badgeText = 'UPCOMING TOMORROW',
  time = '11:00 AM IST',
  companyName = 'Amazon',
  role = 'SDE Intern',
  round = 'Round 1: Technical',
  details = 'Systems & DSA live coding',
  buttonText = 'Launch TACIE Mock Prep',
  companyLogo,
  onPressPrep,
  onPressJoinMeeting,
}: UpcomingInterviewProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <LinearGradient
      colors={['#7C3AED', '#6D28D9', '#4C1D95']}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      className="w-full rounded-[24px] p-4 shadow-lg shadow-purple-950/40"
    >
      {/* Top Header Row */}
      <View className="flex-row items-center justify-between mb-3.5">
        {/* Status Pill Badge */}
        <View className="flex-row items-center bg-white/15 border border-white/20 rounded-full px-2.5 py-1">
          <View className="w-2 h-2 rounded-full bg-[#f472b6] mr-1.5" />
          <Text className="font-poppins-bold text-[10.5px] tracking-wider text-white uppercase">
            {badgeText}
          </Text>
        </View>

        {/* Time Text */}
        <Text className="font-poppins-semibold text-xs leading-4 text-white/95">
          {time}
        </Text>
      </View>

      {/* Middle Company & Role Row */}
      <View className="flex-row items-start mb-4">
        {/* Company Logo Tile */}
        <View className="w-[52px] h-[52px] rounded-2xl bg-white items-center justify-center p-1.5 mr-3.5 shadow-sm">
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
              className="w-10 h-7"
              resizeMode="contain"
              onError={() => setImgError(true)}
            />
          ) : (
            <MaterialCommunityIcons name="domain" size={26} color="#6d28d9" />
          )}
        </View>

        {/* Interview Details */}
        <View className="flex-1 justify-center">
          <Text
            className="font-poppins-bold text-[17px] leading-6 text-white"
            numberOfLines={1}
          >
            {companyName}{' '}
            <Text className="text-white/70 font-poppins">•</Text>{' '}
            <Text className="font-poppins-medium text-[15px] text-purple-100">
              {role}
            </Text>
          </Text>
          <Text className="font-poppins text-xs leading-5 text-purple-200 mt-0.5">
            {round}
          </Text>
          <Text className="font-poppins text-xs leading-5 text-purple-200">
            {details}
          </Text>
        </View>
      </View>

      {/* Action Buttons Row */}
      <View className="flex-row items-center">
        {/* Launch TACIE Mock Prep Primary Pill Button */}
        <TouchableOpacity
          activeOpacity={0.8}
          className="flex-1 h-12 bg-white rounded-2xl flex-row items-center justify-center mr-2.5 shadow-sm"
          onPress={onPressPrep}
        >
          <MaterialCommunityIcons
            name="robot"
            size={20}
            color="#6d28d9"
            style={{ marginRight: 6 }}
          />
          <Text className="font-poppins-bold text-[13.5px] leading-5 text-[#6d28d9]">
            {buttonText}
          </Text>
        </TouchableOpacity>

        {/* Video Call Icon Button */}
        <TouchableOpacity
          activeOpacity={0.7}
          className="w-12 h-12 rounded-2xl bg-white/20 border border-white/25 items-center justify-center"
          onPress={onPressJoinMeeting}
          accessibilityRole="button"
          accessibilityLabel="Join Video Meeting"
        >
          <MaterialCommunityIcons
            name="video-outline"
            size={24}
            color="#ffffff"
          />
        </TouchableOpacity>
      </View>
    </LinearGradient>
  );
}
