import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe] items-center justify-center p-4">
      <Text className="font-poppins-bold text-xl text-slate-900">Home</Text>
      <Text className="font-poppins text-xs text-slate-500 mt-1">Welcome to CareerOS</Text>
    </SafeAreaView>
  );
}
