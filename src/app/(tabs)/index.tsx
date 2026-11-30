import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function DashboardScreen() {
  return (
    <SafeAreaView className="flex-1 bg-[#F7F7F8]" edges={['bottom']}>
      <View className="flex-1 items-center justify-center px-6">
        <Text
          className="text-2xl text-primary"
          style={{ fontFamily: 'Poppins_700Bold' }}
        >
          Dashboard
        </Text>
        <Text
          className="mt-2 text-center text-base text-neutral-500"
          style={{ fontFamily: 'Poppins_400Regular' }}
        >
          Logged in — main app stub
        </Text>
      </View>
    </SafeAreaView>
  );
}
