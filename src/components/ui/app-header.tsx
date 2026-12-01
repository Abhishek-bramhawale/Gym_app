import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Pressable, Text, View } from 'react-native';

import { useAppTheme } from '@/lib/theme-context';

type Props = {
  badgeCount?: number;
};

export function AppHeader({ badgeCount = 0 }: Props) {
  const { colors, isDark, toggleTheme } = useAppTheme();

  return (
    <View className="mb-3 flex-row items-center justify-between">
      <View className="flex-row items-center gap-2.5">
        <Image
          source={require('@/assets/images/logo.png')}
          style={{ width: 40, height: 40, borderRadius: 20 }}
          contentFit="cover"
        />
        <Text
          style={{
            fontFamily: 'Poppins_700Bold',
            fontSize: 17,
            color: colors.text,
          }}
        >
          HI-FI FITNESS
        </Text>
      </View>

      <View className="flex-row items-center gap-2.5">
        <Pressable
          onPress={toggleTheme}
          accessibilityRole="button"
          accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          className="h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: colors.elevated }}
        >
          <Ionicons name={isDark ? 'sunny-outline' : 'moon-outline'} size={20} color={colors.text} />
        </Pressable>

        <View
          className="relative h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: colors.elevated }}
        >
          <Ionicons name="notifications-outline" size={20} color={colors.text} />
          {badgeCount > 0 ? (
            <View
              className="absolute -right-0.5 -top-0.5 h-5 min-w-5 items-center justify-center rounded-full px-1"
              style={{ backgroundColor: colors.primary }}
            >
              <Text
                style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 10, color: '#FFFFFF' }}
              >
                {badgeCount}
              </Text>
            </View>
          ) : null}
        </View>

        <Image
          source={require('@/assets/images/owner-avatar.jpg')}
          style={{ width: 40, height: 40, borderRadius: 20 }}
          contentFit="cover"
        />
      </View>
    </View>
  );
}
