import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/lib/theme-context';

/** PDF generation lands in a later pass — placeholder receipt screen. */
export default function ReceiptPlaceholderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors, isDark } = useAppTheme();

  return (
    <SafeAreaView className="flex-1 bg-app-bg dark:bg-dark-bg">
      <View className="flex-row items-center gap-3 px-4 pb-2 pt-1">
        <Pressable
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-xl bg-app-chip dark:bg-dark-elevated"
        >
          <Ionicons name="arrow-back" size={20} color={isDark ? '#FFF' : '#1A1A1A'} />
        </Pressable>
        <Text className="text-xl text-app-text dark:text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
          Receipt
        </Text>
      </View>

      <View className="flex-1 items-center justify-center px-6">
        <Ionicons name="document-text-outline" size={48} color={colors.primary} />
        <Text
          className="mt-4 text-center text-base text-app-text dark:text-white"
          style={{ fontFamily: 'Poppins_600SemiBold' }}
        >
          Receipt PDF coming soon
        </Text>
        <Text
          className="mt-2 text-center text-sm text-app-muted dark:text-dark-muted"
          style={{ fontFamily: 'Poppins_400Regular' }}
        >
          Payment id: {id}
        </Text>
      </View>
    </SafeAreaView>
  );
}
