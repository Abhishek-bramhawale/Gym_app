import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function MoreScreen() {
  return (
    <SafeAreaView className="flex-1 bg-app-bg dark:bg-dark-bg">
      <View className="flex-1 items-center justify-center px-6">
        <Text
          className="text-xl text-app-text dark:text-white"
          style={{ fontFamily: 'Poppins_700Bold' }}
        >
          More
        </Text>
        <Text
          className="mt-2 text-center text-app-muted dark:text-dark-muted"
          style={{ fontFamily: 'Poppins_400Regular' }}
        >
          Theme toggle will move here later
        </Text>
      </View>
    </SafeAreaView>
  );
}
