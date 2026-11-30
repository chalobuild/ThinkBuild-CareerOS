import { useState } from 'react';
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
import { useResumeStudioStore } from '../stores/resumeStudioStore';
import TemplateThumbnail from '../components/TemplateThumbnail';

export default function ResumeTemplatesScreen() {
  const router = useRouter();
  const [showSearch, setShowSearch] = useState(false);

  const templateFilters = useResumeStudioStore((s) => s.templateFilters);
  const selectedTemplateFilter = useResumeStudioStore((s) => s.selectedTemplateFilter);
  const setTemplateFilter = useResumeStudioStore((s) => s.setTemplateFilter);
  const templateSearchQuery = useResumeStudioStore((s) => s.templateSearchQuery);
  const setTemplateSearchQuery = useResumeStudioStore((s) => s.setTemplateSearchQuery);
  const templates = useResumeStudioStore((s) => s.templates);
  const activeTemplateId = useResumeStudioStore((s) => s.activeTemplateId);
  const selectTemplate = useResumeStudioStore((s) => s.selectTemplate);
  const templateBannerText = useResumeStudioStore((s) => s.templateBannerText);

  const filteredTemplates = templates.filter((tpl) => {
    const matchesSearch = tpl.name
      .toLowerCase()
      .includes(templateSearchQuery.trim().toLowerCase());
    if (!matchesSearch) return false;
    if (selectedTemplateFilter === 'All') return true;
    if (selectedTemplateFilter === 'ATS-safe') return tpl.isAtsSafe;
    return tpl.category === selectedTemplateFilter;
  });

  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe]" edges={['top', 'left', 'right']}>
      {/* ── Header ── */}
      <View className="flex-row items-center justify-between px-4 pt-2 pb-3">
        <TouchableOpacity
          activeOpacity={0.7}
          className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
          onPress={() => router.back()}
        >
          <MaterialCommunityIcons name="chevron-left" size={22} color="#0f172a" />
        </TouchableOpacity>

        <Text className="font-poppins-bold text-lg text-slate-900">Templates</Text>

        <TouchableOpacity
          activeOpacity={0.7}
          className="w-9 h-9 rounded-full bg-white border border-slate-200 items-center justify-center shadow-sm"
          onPress={() => setShowSearch((prev) => !prev)}
        >
          <MaterialCommunityIcons name="magnify" size={20} color="#0f172a" />
        </TouchableOpacity>
      </View>

      {showSearch ? (
        <View className="mx-4 mb-3 bg-white border border-slate-200 rounded-xl px-3.5 h-10 flex-row items-center">
          <MaterialCommunityIcons name="magnify" size={18} color="#94a3b8" />
          <TextInput
            className="flex-1 ml-2 font-poppins text-xs text-slate-900"
            placeholder="Search templates..."
            placeholderTextColor="#94a3b8"
            value={templateSearchQuery}
            onChangeText={setTemplateSearchQuery}
            autoFocus
          />
          {templateSearchQuery.length > 0 ? (
            <TouchableOpacity onPress={() => setTemplateSearchQuery('')}>
              <MaterialCommunityIcons name="close-circle" size={16} color="#94a3b8" />
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* ── Filter Pills ── */}
      <View className="mb-3">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16 }}
        >
          {templateFilters.map((filter) => {
            const isActive = filter === selectedTemplateFilter;
            return (
              <TouchableOpacity
                key={filter}
                activeOpacity={0.75}
                className={`mr-2 px-4 py-2 rounded-full border ${
                  isActive
                    ? 'bg-[#6d28d9] border-[#6d28d9]'
                    : 'bg-white border-slate-200'
                }`}
                onPress={() => setTemplateFilter(filter)}
              >
                <Text
                  className={`font-poppins-semibold text-xs ${
                    isActive ? 'text-white' : 'text-slate-700'
                  }`}
                >
                  {filter}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Info Banner ── */}
        <View className="bg-purple-50/70 border border-purple-100 rounded-2xl p-3.5 mb-4 flex-row items-start">
          <MaterialCommunityIcons
            name="arrow-right"
            size={15}
            color="#6d28d9"
            style={{ marginTop: 2 }}
          />
          <Text className="font-poppins text-xs text-slate-700 leading-4 ml-2 flex-1">
            {templateBannerText}
          </Text>
        </View>

        {/* ── 2-Column Template Grid ── */}
        <View className="flex-row flex-wrap justify-between">
          {filteredTemplates.map((tpl) => {
            const isInUse = tpl.id === activeTemplateId;

            return (
              <View
                key={tpl.id}
                className={`w-[48%] bg-white rounded-2xl p-3 mb-3.5 shadow-sm border ${
                  isInUse ? 'border-[#6d28d9]' : 'border-slate-200/80'
                }`}
              >
                <TemplateThumbnail layoutKind={tpl.layoutKind} />

                <Text className="font-poppins-bold text-sm text-slate-900 mt-3 mb-1.5">
                  {tpl.name}
                </Text>

                {/* Badges */}
                <View className="flex-row flex-wrap items-center mb-3">
                  <View
                    className={`rounded-full px-2 py-0.5 mr-1 mb-1 ${
                      tpl.isAtsSafe ? 'bg-emerald-50' : 'bg-amber-50'
                    }`}
                  >
                    <Text
                      className={`font-poppins-semibold text-[10px] ${
                        tpl.isAtsSafe ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {tpl.atsBadge}
                    </Text>
                  </View>

                  <View
                    className={`rounded-full px-2 py-0.5 mb-1 ${
                      tpl.tierLabel === 'Premium' ? 'bg-purple-50' : 'bg-slate-100'
                    }`}
                  >
                    <Text
                      className={`font-poppins-semibold text-[10px] ${
                        tpl.tierLabel === 'Premium' ? 'text-brand' : 'text-slate-600'
                      }`}
                    >
                      {tpl.tierLabel}
                    </Text>
                  </View>
                </View>

                {/* Action Button */}
                {isInUse ? (
                  <View className="border border-slate-200 rounded-xl py-2 items-center">
                    <Text className="font-poppins-semibold text-xs text-slate-700">In use</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    className="bg-[#6d28d9] rounded-xl py-2 items-center"
                    onPress={() => {
                      selectTemplate(tpl.id);
                      Alert.alert('Template Selected', `Switched to ${tpl.name} template.`);
                    }}
                  >
                    <Text className="font-poppins-bold text-xs text-white">Preview</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
