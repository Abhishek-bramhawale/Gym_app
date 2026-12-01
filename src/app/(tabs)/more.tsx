import { Ionicons } from '@expo/vector-icons';
import { Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppTheme } from '@/lib/theme-context';

export default function MoreScreen() {
  const { colors, isDark, toggleTheme, theme } = useAppTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View className="px-4 pt-2">
        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 28, color: colors.text }}>
          More
        </Text>

        <Pressable
          onPress={toggleTheme}
          className="mt-5 flex-row items-center justify-between rounded-3xl px-4 py-4"
          style={{ backgroundColor: colors.card }}
        >
          <View className="flex-row items-center gap-3">
            <View
              className="h-10 w-10 items-center justify-center rounded-full"
              style={{ backgroundColor: colors.elevated }}
            >
              <Ionicons
                name={isDark ? 'moon' : 'sunny'}
                size={18}
                color={colors.text}
              />
            </View>
            <View>
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.text }}>
                Appearance
              </Text>
              <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: colors.muted }}>
                {theme === 'dark' ? 'Dark mode' : 'Light mode'}
              </Text>
            </View>
          </View>
          <View
            className="rounded-full px-3 py-1.5"
            style={{ backgroundColor: colors.elevated }}
          >
            <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 12, color: colors.text }}>
              Tap to switch
            </Text>
          </View>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
