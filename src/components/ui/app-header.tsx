import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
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
        <PressableHighlight
          onPress={toggleTheme}
          accessibilityRole="button"
          accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          radius={20}
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={20}
            color={colors.text}
          />
        </PressableHighlight>

        <View style={{ position: 'relative', height: 40, width: 40 }}>
          <PressableHighlight
            accessibilityRole="button"
            accessibilityLabel={
              unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
            }
            radius={20}
            style={{
              height: 40,
              width: 40,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.elevated,
            }}
            onPress={() => router.push('/notifications')}
          >
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
          </PressableHighlight>
          {unread > 0 ? (
            <View
              pointerEvents="none"
              className="absolute -right-0.5 -top-0.5 h-5 min-w-5 items-center justify-center rounded-full px-1"
              style={{ backgroundColor: colors.primary, zIndex: 2 }}
            >
              <Text
                style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 10, color: '#FFFFFF' }}
              >
                {badgeLabel}
              </Text>
            </View>
          ) : null}
        </View>

        <PressableHighlight
          onPress={() => router.push('/owner-profile')}
          accessibilityRole="button"
          accessibilityLabel="Owner profile"
          radius={20}
          style={{ height: 40, width: 40 }}
        >
          <Image
            source={
              avatarUri ? { uri: avatarUri } : require('@/assets/images/owner-avatar.jpg')
            }
            style={{ width: 40, height: 40, borderRadius: 20 }}
            contentFit="cover"
          />
        </PressableHighlight>
      </View>
    </View>
  );
}
