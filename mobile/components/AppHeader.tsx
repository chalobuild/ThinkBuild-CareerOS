import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import { useProfileStore } from '../stores/profileStore';

interface AppHeaderProps {
  onSearchPress?: () => void;
  onNotificationPress?: () => void;
  rightPillLabel?: string;
  onRightPillPress?: () => void;
  hideSearch?: boolean;
  hideAvatar?: boolean;
}

export default function AppHeader({
  onSearchPress,
  onNotificationPress,
  rightPillLabel,
  onRightPillPress,
  hideSearch = false,
  hideAvatar = false,
}: AppHeaderProps) {
  const router = useRouter();
  const college = useProfileStore((s) => s.user.college);
  const initials = useProfileStore((s) => s.user.initials);
  const avatarLetter = initials.charAt(0);

  return (
    <View className="flex-row items-center justify-between px-4 pt-3 pb-2">
      {/* Left: Brand + College Pill */}
      <View className="flex-row items-center">
        <Text className="font-poppins-bold text-xl leading-6 text-slate-900">
          CareerOS
        </Text>
        <View className="ml-2 bg-slate-100 rounded-md px-2 py-0.5">
          <Text className="font-poppins-semibold text-[10px] text-slate-600">
            {college}
          </Text>
        </View>
      </View>

      {/* Right: Optional Pill + Search + Bell + Avatar */}
      <View className="flex-row items-center">
        {rightPillLabel && onRightPillPress ? (
          <TouchableOpacity
            activeOpacity={0.8}
            className="bg-purple-50 border border-purple-200/80 rounded-full px-3 py-1.5 mr-1.5"
            onPress={onRightPillPress}
          >
            <Text className="font-poppins-bold text-[11px] text-brand">
              {rightPillLabel}
            </Text>
          </TouchableOpacity>
        ) : null}

        {!hideSearch ? (
          <TouchableOpacity
            activeOpacity={0.7}
            className="w-9 h-9 items-center justify-center mr-1"
            onPress={
              onSearchPress ??
              (() => Alert.alert('Search', 'Search jobs, skills, or roadmap...'))
            }
          >
            <MaterialCommunityIcons name="magnify" size={21} color="#475569" />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          activeOpacity={0.7}
          className="w-9 h-9 items-center justify-center mr-1.5 relative"
          onPress={
            onNotificationPress ??
            (() => Alert.alert('Notifications', 'You have 1 new interview update.'))
          }
        >
          <MaterialCommunityIcons name="bell-outline" size={20} color="#475569" />
          <View className="w-2 h-2 rounded-full bg-red-500 absolute top-2 right-2 border border-white" />
        </TouchableOpacity>

        {!hideAvatar ? (
          <TouchableOpacity
            activeOpacity={0.8}
            className="w-8 h-8 rounded-full bg-[#6d28d9] items-center justify-center"
            onPress={() => router.push('/(dashboard)/profile' as any)}
          >
            <Text className="font-poppins-bold text-xs text-white">{avatarLetter}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}
