import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ensureNotificationsRealtime } from '@/lib/notifications-realtime';
import { loadOwnerProfile } from '@/lib/owner-profile';
import { fetchUnreadCount, notificationKeys } from '@/lib/queries/notifications';
import { useAppTheme } from '@/lib/theme-context';

export function AppHeader() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  const { data: unread = 0 } = useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: fetchUnreadCount,
    staleTime: 30_000,
  });

  const refreshAvatar = useCallback(async () => {
    const profile = await loadOwnerProfile();
    setAvatarUri(profile.photoUri);
  }, []);

  useEffect(() => {
    ensureNotificationsRealtime(queryClient);
  }, [queryClient]);

  useFocusEffect(
    useCallback(() => {
      void refreshAvatar();
    }, [refreshAvatar])
  );

  const badgeLabel = unread > 99 ? '99+' : String(unread);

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
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={20}
            color={colors.text}
          />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
          }
          className="relative h-10 w-10 items-center justify-center rounded-full"
          style={{ backgroundColor: colors.elevated }}
          onPress={() => router.push('/notifications')}
        >
          <Ionicons name="notifications-outline" size={20} color={colors.text} />
          {unread > 0 ? (
            <View
              className="absolute -right-0.5 -top-0.5 h-5 min-w-5 items-center justify-center rounded-full px-1"
              style={{ backgroundColor: colors.primary }}
            >
              <Text
                style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 10, color: '#FFFFFF' }}
              >
                {badgeLabel}
              </Text>
            </View>
          ) : null}
        </Pressable>

        <Pressable
          onPress={() => router.push('/owner-profile')}
          accessibilityRole="button"
          accessibilityLabel="Owner profile"
        >
          <Image
            source={
              avatarUri ? { uri: avatarUri } : require('@/assets/images/owner-avatar.jpg')
            }
            style={{ width: 40, height: 40, borderRadius: 20 }}
            contentFit="cover"
          />
        </Pressable>
      </View>
    </View>
  );
}
