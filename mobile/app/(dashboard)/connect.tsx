import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function ConnectScreen() {
  return (
    <SafeAreaView className="flex-1 bg-[#f8f9fe] items-center justify-center p-4">
      <Text className="font-poppins-bold text-xl text-slate-900">Connect</Text>
      <Text className="font-poppins text-xs text-slate-500 mt-1">Alumni & Peer Network</Text>
    </SafeAreaView>
  );
}
