import { useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { cssInterop } from 'nativewind';

cssInterop(LinearGradient, { className: 'style' });
cssInterop(SafeAreaView, { className: 'style' });

type FilterType = 'action' | 'stage' | 'company';

export default function ApplicationsScreen() {
  const [activeFilter, setActiveFilter] = useState<FilterType>('action');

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
          <View className="flex-row items-center justify-between mb-4">
            {/* Logo */}
            <View className="flex-row items-center">
              <View className="w-8 h-8 rounded-lg bg-brand items-center justify-center">
                <MaterialCommunityIcons
                  name="chart-line-variant"
                  size={18}
                  color="#ffffff"
                />
              </View>
              <Text className="ml-2 font-poppins-bold text-xl leading-6 text-slate-900">
                CareerOS
              </Text>
            </View>

            {/* Header Right Actions */}
            <View className="flex-row items-center">
              <TouchableOpacity
                activeOpacity={0.7}
                className="w-9 h-9 items-center justify-center mr-1"
                onPress={() => handleAction('Search', 'Search applications...')}
              >
                <MaterialCommunityIcons
                  name="magnify"
                  size={22}
                  color="#0f172a"
                />
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                className="w-8 h-8 rounded-full bg-[#6d28d9] items-center justify-center ml-1"
                onPress={() => handleAction('Profile', 'Logged in as Student')}
              >
                <Text className="font-poppins-bold text-sm text-white">S</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Title & Subtitle */}
          <Text className="font-poppins-bold text-[24px] leading-8 text-slate-900 mb-1">
            My Applications
          </Text>
          <Text className="font-poppins text-xs leading-5 mb-4">
            <Text className="font-poppins-bold text-[#b45309]">2 need your action</Text>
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

          {/* Section: Needs your action */}
          <View className="flex-row items-center mb-3">
            <View className="w-2 h-2 rounded-full bg-amber-500 mr-2" />
            <Text className="font-poppins-bold text-sm text-slate-900">
              Needs your action{' '}
              <Text className="font-poppins text-slate-400 font-normal">2</Text>
            </Text>
          </View>

          {/* Card 1: Microsoft */}
          <View className="bg-white rounded-2xl p-4 mb-3.5 border border-slate-100 shadow-sm relative overflow-hidden">
            {/* Clean left accent line */}
            <View className="absolute left-0 top-0 bottom-0 w-1.5 bg-amber-500" />

            <View className="flex-row items-start justify-between mb-2 pl-1">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="w-11 h-11 rounded-xl bg-purple-100/70 items-center justify-center mr-3">
                  <Text className="font-poppins-bold text-base text-[#5438d8]">
                    M
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="font-poppins-bold text-sm text-slate-900">
                    Microsoft
                  </Text>
                  <Text className="font-poppins text-xs text-slate-500 leading-4">
                    Cloud Solutions{'\n'}Engineer
                  </Text>
                </View>
              </View>

              <View className="bg-amber-50 border border-amber-200/80 rounded-full px-2.5 py-1 self-start">
                <Text className="font-poppins-medium text-[11px] text-amber-700">
                  Assessment pending
                </Text>
              </View>
            </View>

            <Text className="font-poppins text-xs text-slate-500 mt-1 mb-3 pl-1">
              Complete by <Text className="font-poppins-bold text-slate-700">Oct 16</Text> · 60 min
            </Text>

            <TouchableOpacity
              activeOpacity={0.8}
              className="h-11 rounded-2xl bg-[#6d28d9] items-center justify-center shadow-sm"
              onPress={() => handleAction('Assessment', 'Starting Microsoft assessment...')}
            >
              <Text className="font-poppins-bold text-xs text-white" disabled={true}>
                
              </Text>
            </TouchableOpacity>
          </View>

          {/* Card 2: Infosys */}
          <View className="bg-white rounded-2xl p-4 mb-4 border border-slate-100 shadow-sm relative overflow-hidden">
            {/* Clean left accent line */}
            <View className="absolute left-0 top-0 bottom-0 w-1.5 bg-emerald-500" />

            <View className="flex-row items-start justify-between mb-2 pl-1">
              <View className="flex-row items-center flex-1 mr-2">
                <View className="w-11 h-11 rounded-xl bg-purple-100/70 items-center justify-center mr-3">
                  <Text className="font-poppins-bold text-base text-[#5438d8]">
                    I
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="font-poppins-bold text-sm text-slate-900">
                    Infosys
                  </Text>
                  <Text className="font-poppins text-xs text-slate-500">
                    Specialist Programme
                  </Text>
                </View>
              </View>

              <View className="bg-emerald-50 border border-emerald-200/80 rounded-full px-2.5 py-1 self-start">
                <Text className="font-poppins-medium text-[11px] text-emerald-700">
                  Offer received
                </Text>
              </View>
            </View>

            <Text className="font-poppins text-xs text-slate-600 mt-1 mb-3 pl-1">
              <Text className="font-poppins-bold text-slate-800">₹9.5 LPA</Text> · Upload acceptance proof
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              className="h-11 rounded-2xl bg-white border border-purple-300 items-center justify-center shadow-sm"
              onPress={() => handleAction('Offer', 'Viewing Infosys offer letter...')}
            >
              <Text className="font-poppins-bold text-sm text-[#6d28d9]">
                View offer
              </Text>
            </TouchableOpacity>
          </View>

          {/* Section: Waiting on others */}
          <View className="flex-row items-center mb-3">
            <View className="w-2 h-2 rounded-full bg-slate-400 mr-2" />
            <Text className="font-poppins-bold text-sm text-slate-900">
              Waiting on others{' '}
              <Text className="font-poppins text-slate-400 font-normal">1</Text>
            </Text>
          </View>

          {/* Card 3: Atlassian */}
          <View className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm mb-4">
            <View className="flex-row items-center">
              <View className="w-11 h-11 rounded-xl bg-slate-100 items-center justify-center mr-3">
                <Text className="font-poppins-bold text-base text-slate-800">
                  A
                </Text>
              </View>
              <View className="flex-1">
                <Text className="font-poppins-bold text-sm text-slate-900">
                  Atlassian
                </Text>
                <Text className="font-poppins text-xs text-slate-500">
                  Slot assignment pending
                </Text>
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Floating Action Button (FAB): + Off-campus */}
        <TouchableOpacity
          activeOpacity={0.85}
          className="absolute right-4 bottom-4 bg-[#17153a] rounded-full px-4 py-2.5 shadow-lg flex-row items-center border border-slate-700/40"
          onPress={() => handleAction('Off-Campus', 'Add new off-campus application')}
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
