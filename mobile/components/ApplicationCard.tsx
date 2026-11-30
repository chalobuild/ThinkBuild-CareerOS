import { Text, TouchableOpacity, View } from 'react-native';
import type { Application } from '../types/application';

export interface ApplicationCardProps {
  application: Application;
  onAction?: () => void;
  isLastInSection?: boolean;
}

const statusStyles: Record<
  Application['status'],
  { accent?: string; badge?: string; badgeText?: string }
> = {
  'assessment-pending': {
    accent: 'bg-amber-500',
    badge: 'bg-amber-50 border-amber-200/80 text-amber-700',
    badgeText: 'Assessment pending',
  },
  'offer-received': {
    accent: 'bg-emerald-500',
    badge: 'bg-emerald-50 border-emerald-200/80 text-emerald-700',
    badgeText: 'Offer received',
  },
  waiting: {},
};

export default function ApplicationCard({
  application,
  onAction,
  isLastInSection = false,
}: ApplicationCardProps) {
  const { companyName, role, status, detail, action } = application;
  const styles = statusStyles[status];

  return (
    <View
      className={`bg-white rounded-2xl p-4 ${
        isLastInSection ? 'mb-4' : 'mb-3.5'
      } border border-slate-100 shadow-sm relative overflow-hidden`}
    >
      {styles.accent ? (
        <View className={`absolute left-0 top-0 bottom-0 w-1.5 ${styles.accent}`} />
      ) : null}

      <View
        className={
          status === 'waiting'
            ? 'flex-row items-center'
            : 'flex-row items-start justify-between mb-2 pl-1'
        }
      >
        <View className="flex-row items-center flex-1 mr-2">
          <View
            className={`w-11 h-11 rounded-xl items-center justify-center mr-3 ${
              status === 'waiting' ? 'bg-slate-100' : 'bg-purple-100/70'
            }`}
          >
            <Text
              className={`font-poppins-bold text-base ${
                status === 'waiting' ? 'text-slate-800' : 'text-[#5438d8]'
              }`}
            >
              {companyName.charAt(0)}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="font-poppins-bold text-sm text-slate-900">
              {companyName}
            </Text>
            <Text className="font-poppins text-xs text-slate-500 leading-4">
              {role}
            </Text>
          </View>
        </View>

        {styles.badge && styles.badgeText ? (
          <View
            className={`border rounded-full px-2.5 py-1 self-start ${styles.badge}`}
          >
            <Text className="font-poppins-medium text-[11px]">
              {styles.badgeText}
            </Text>
          </View>
        ) : null}
      </View>

      {detail ? (
        <Text
          className={`font-poppins text-xs ${
            status === 'offer-received' ? 'text-slate-600' : 'text-slate-500'
          } mt-1 mb-3 pl-1`}
        >
          {detail.prefix}
          {detail.emphasis ? (
            <Text
              className={`font-poppins-bold ${
                status === 'offer-received' ? 'text-slate-800' : 'text-slate-700'
              }`}
            >
              {detail.emphasis}
            </Text>
          ) : null}
          {detail.suffix}
        </Text>
      ) : null}

      {action ? (
        <TouchableOpacity
          activeOpacity={status === 'offer-received' ? 0.7 : 0.8}
          className={`h-11 rounded-2xl items-center justify-center shadow-sm ${
            status === 'offer-received'
              ? 'bg-white border border-purple-300'
              : 'bg-[#6d28d9]'
          }`}
          onPress={onAction}
        >
          <Text
            className={`font-poppins-bold ${
              status === 'offer-received'
                ? 'text-sm text-[#6d28d9]'
                : 'text-xs text-white'
            }`}
          >
            {action.label}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}
