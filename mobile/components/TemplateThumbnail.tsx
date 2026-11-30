import { View } from 'react-native';
import type { TemplateLayoutKind } from '../types/resumeStudio';

interface TemplateThumbnailProps {
  layoutKind: TemplateLayoutKind;
}

export default function TemplateThumbnail({ layoutKind }: TemplateThumbnailProps) {
  if (layoutKind === 'modern-tech') {
    return (
      <View className="h-24 rounded-xl bg-slate-50 border border-slate-100 p-2.5 justify-between">
        <View className="h-3.5 w-full rounded bg-[#6d28d9]" />
        <View className="h-1.5 w-16 rounded bg-slate-300 mt-1" />
        <View className="h-1 w-full rounded bg-slate-200" />
        <View className="h-1 w-4/5 rounded bg-slate-200" />
        <View className="h-1.5 w-12 rounded bg-purple-300 mt-1" />
        <View className="h-1 w-full rounded bg-slate-200" />
        <View className="h-1 w-3/4 rounded bg-slate-200" />
      </View>
    );
  }

  if (layoutKind === 'two-column') {
    return (
      <View className="h-24 rounded-xl bg-slate-50 border border-slate-100 p-2 flex-row">
        <View className="w-1/3 bg-purple-100/70 rounded-lg p-1.5 mr-2 justify-between">
          <View className="w-4 h-4 rounded-full bg-purple-300" />
          <View className="h-1 w-full rounded bg-purple-300/80" />
          <View className="h-1 w-4/5 rounded bg-purple-200" />
          <View className="h-1 w-full rounded bg-purple-200" />
        </View>
        <View className="flex-1 justify-between py-0.5">
          <View className="h-2 w-14 rounded bg-slate-700" />
          <View className="h-1 w-full rounded bg-slate-200" />
          <View className="h-1 w-5/6 rounded bg-slate-200" />
          <View className="h-1.5 w-10 rounded bg-purple-300" />
          <View className="h-1 w-full rounded bg-slate-200" />
          <View className="h-1 w-3/4 rounded bg-slate-200" />
        </View>
      </View>
    );
  }

  if (layoutKind === 'creative') {
    return (
      <View className="h-24 rounded-xl bg-slate-50 border border-slate-100 p-2 flex-row">
        <View className="w-1/3 bg-purple-100 rounded-lg p-1.5 mr-2 justify-between">
          <View className="h-2.5 w-full rounded bg-purple-400" />
          <View className="h-1 w-full rounded bg-purple-200" />
          <View className="h-1 w-3/4 rounded bg-purple-200" />
          <View className="h-1 w-full rounded bg-purple-200" />
        </View>
        <View className="flex-1 justify-between py-0.5">
          <View className="h-2 w-12 rounded bg-purple-700" />
          <View className="h-1 w-full rounded bg-slate-200" />
          <View className="h-1 w-4/5 rounded bg-slate-200" />
          <View className="h-1.5 w-10 rounded bg-purple-400" />
          <View className="h-1 w-full rounded bg-slate-200" />
          <View className="h-1 w-5/6 rounded bg-slate-200" />
        </View>
      </View>
    );
  }

  // classic / campus-fresher / minimal
  return (
    <View className="h-24 rounded-xl bg-slate-50 border border-slate-100 p-2.5 justify-between">
      <View className="h-2.5 w-16 rounded bg-slate-800" />
      <View className="h-1 w-24 rounded bg-slate-300" />
      <View className="h-1 w-full rounded bg-slate-200 mt-1" />
      <View className="h-1 w-5/6 rounded bg-slate-200" />
      <View className="h-1.5 w-12 rounded bg-purple-300 mt-1" />
      <View className="h-1 w-full rounded bg-slate-200" />
      <View className="h-1 w-4/5 rounded bg-slate-200" />
    </View>
  );
}
