import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/lib/theme-context';

export default function PaymentsScreen() {
  const { colors } = useAppTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View className="flex-1 items-center justify-center px-6">
        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 20, color: colors.text }}>
          Payments
        </Text>
        <Text
          style={{
            fontFamily: 'Poppins_400Regular',
            color: colors.muted,
            textAlign: 'center',
            marginTop: 8,
          }}
        >
          Coming next
        </Text>
      </View>
    </SafeAreaView>
  );
}
