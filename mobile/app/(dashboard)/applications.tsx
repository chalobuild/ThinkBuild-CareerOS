import { Fragment, useEffect, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cssInterop } from 'nativewind';
import ApplicationCard from '../../components/ApplicationCard';
import AppHeader from '../../components/AppHeader';
import { useApplicationStore } from '../../stores/applicationStore';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

type FilterType = 'action' | 'stage' | 'company';

export default function ApplicationsScreen() {
  const router = useRouter();
  const [activeFilter, setActiveFilter] = useState<FilterType>('action');
  const applications = useApplicationStore((state) => state.applications);
  const rewardPoints = useApplicationStore((state) => state.rewardPoints);
  const fetchApplications = useApplicationStore((state) => state.fetchApplications);

  useEffect(() => {
    void fetchApplications();
  }, [fetchApplications]);
  const applicationSections = [
    {
      id: 'action' as const,
      title: 'Needs your action',
      dotClass: 'bg-amber-500',
      applications: applications.filter(
        (application) => application.section === 'action',
      ),
    },
    {
      id: 'waiting' as const,
      title: 'Waiting on others',
      dotClass: 'bg-slate-400',
      applications: applications.filter(
        (application) => application.section === 'waiting',
      ),
    },
  ];

  const handleAction = (title: string, msg: string) => {
    Alert.alert(title, msg);
  };

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      {/* Outer Container with FAB */}
      <View className="flex-1 relative">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 120 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View className="-mx-4 -mt-3 mb-3">
            <AppHeader
              rightPillLabel={`${rewardPoints} pts`}
              onRightPillPress={() => router.push('/off-campus-add' as any)}
              onSearchPress={() => handleAction('Search', 'Search applications...')}
            />
          </View>

          {/* Title & Subtitle */}
          <Text className="font-poppins-bold text-[24px] leading-8 text-slate-900 mb-1">
            My Applications
          </Text>
          <Text className="font-poppins text-xs leading-5 mb-4">
            <Text className="font-poppins-bold text-[#b45309]">
              {applicationSections[0].applications.length} need your action
            </Text>
            <Text className="text-slate-500"> · 1 interview tomorrow · 1 waiting</Text>
          </Text>

          {/* Hero Gradient Card: Up Next */}
          <LinearGradient
            colors={['#4C1D95', '#6D28D9']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 22, padding: 18 }}
            className="w-full mb-4 shadow-md shadow-purple-950/30 overflow-hidden"
          >
            {/* Hero Card Header */}
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center bg-white/20 px-2.5 py-1 rounded-full">
                <View className="w-1.5 h-1.5 rounded-full bg-pink-300 mr-1.5" />
                <Text className="font-poppins-bold text-[10px] tracking-wider text-white uppercase">
                  UP NEXT - TOMORROW
                </Text>
              </View>
              <Text className="font-poppins-semibold text-xs text-white">
                11:00 AM IST
              </Text>
            </View>

            {/* Hero Company & Role */}
            <Text className="font-poppins-bold text-[18px] leading-6 text-white mb-0.5">
              Amazon <Text className="font-poppins">•</Text> SDE Intern
            </Text>
            <Text className="font-poppins text-xs text-purple-200 mb-3.5">
              Round 1 - Technical (Systems & DSA, live coding)
            </Text>

            {/* Launch TACIE Button */}
            <TouchableOpacity
              activeOpacity={0.8}
              className="h-11 rounded-2xl bg-white items-center justify-center shadow-sm"
              onPress={() => handleAction('Mock Prep', 'Launching TACIE AI Mock Prep...')}
            >
              <Text className="font-poppins-bold text-[14px] text-[#6d28d9]">
                Prepare with TACIE
              </Text>
            </TouchableOpacity>
          </LinearGradient>

          {/* Filter Pills Row */}
          <View className="flex-row items-center justify-between mb-5">
            <View className="flex-row items-center bg-[#f1f3f9]/70 p-1 rounded-2xl">
              <TouchableOpacity
                activeOpacity={0.7}
                className={`py-2 px-3.5 rounded-xl ${
                  activeFilter === 'action'
                    ? 'bg-white shadow-sm border border-purple-200/60'
                    : ''
                }`}
                onPress={() => setActiveFilter('action')}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    activeFilter === 'action' ? 'text-brand' : 'text-slate-600'
                  }`}
                >
                  By action
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                className={`py-2 px-3.5 rounded-xl ${
                  activeFilter === 'stage'
                    ? 'bg-white shadow-sm border border-purple-200/60'
                    : ''
                }`}
                onPress={() => setActiveFilter('stage')}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    activeFilter === 'stage' ? 'text-brand' : 'text-slate-600'
                  }`}
                >
                  By stage
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.7}
                className={`py-2 px-3.5 rounded-xl ${
                  activeFilter === 'company'
                    ? 'bg-white shadow-sm border border-purple-200/60'
                    : ''
                }`}
                onPress={() => setActiveFilter('company')}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    activeFilter === 'company' ? 'text-brand' : 'text-slate-600'
                  }`}
                >
                  By company
                </Text>
              </TouchableOpacity>
            </View>

            {/* Filter Icon Button */}
            <TouchableOpacity
              activeOpacity={0.7}
              className="w-10 h-10 rounded-xl bg-white border border-slate-200 items-center justify-center shadow-sm ml-2"
              onPress={() => handleAction('Filter', 'Filter options')}
            >
              <MaterialCommunityIcons
                name="filter-variant"
                size={20}
                color="#0f172a"
              />
            </TouchableOpacity>
          </View>

          {applicationSections.map((section) => (
            <Fragment key={section.id}>
              {section.applications.length > 0 ? (
                <View className="flex-row items-center mb-3">
                  <View
                    className={`w-2 h-2 rounded-full mr-2 ${section.dotClass}`}
                  />
                  <Text className="font-poppins-bold text-sm text-slate-900">
                    {section.title}{' '}
                    <Text className="font-poppins text-slate-400 font-normal">
                      {section.applications.length}
                    </Text>
                  </Text>
                </View>
              ) : null}

              {section.applications.map((application, index) => {
                const action = application.action;

                return (
                  <ApplicationCard
                    key={application.id}
                    application={application}
                    onAction={
                      action
                        ? () => handleAction(action.title, action.message)
                        : undefined
                    }
                    isLastInSection={index === section.applications.length - 1}
                  />
                );
              })}
            </Fragment>
          ))}
        </ScrollView>

        {/* Floating Action Button (FAB): + Off-campus */}
        <TouchableOpacity
          activeOpacity={0.85}
          className="absolute right-4 bottom-4 bg-[#17153a] rounded-full px-4 py-2.5 shadow-lg flex-row items-center border border-slate-700/40"
          onPress={() => router.push('/off-campus-add' as any)}
        >
          <MaterialCommunityIcons name="plus" size={18} color="#ffffff" style={{ marginRight: 4 }} />
          <Text className="font-poppins-bold text-xs text-white">
            Off-campus
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
