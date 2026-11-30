import { Ionicons } from '@expo/vector-icons';
import { Pressable, Text, View } from 'react-native';

import { useAppTheme } from '@/lib/theme-context';

type Props = {
  badgeCount?: number;
};

export function AppHeader({ badgeCount = 0 }: Props) {
  const { isDark, toggleTheme } = useAppTheme();
  const iconColor = isDark ? '#FFFFFF' : '#1A1A1A';

  return (
    <View className="mb-4 flex-row items-center justify-between">
      <View className="flex-row items-center gap-2.5">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-primary">
          <Text className="text-sm text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
            HF
          </Text>
        </View>
        <Text
          className="text-lg text-app-text dark:text-white"
          style={{ fontFamily: 'Poppins_700Bold' }}
        >
          HI-FI FITNESS
        </Text>
      </View>

      <View className="flex-row items-center gap-3">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Toggle theme"
          onPress={toggleTheme}
          className="h-10 w-10 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated"
        >
          <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={iconColor} />
        </Pressable>

        <View className="relative h-10 w-10 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated">
          <Ionicons name="notifications-outline" size={20} color={iconColor} />
          {badgeCount > 0 ? (
            <View className="absolute -right-0.5 -top-0.5 h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1">
              <Text className="text-[10px] text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                {badgeCount}
              </Text>
            </View>
          ) : null}
        </View>

        <View className="h-10 w-10 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated">
          <Ionicons name="person" size={18} color={iconColor} />
        </View>
      </View>
    </View>
  );
}
