import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  FlatList,
  Pressable,
  Text,
  View,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NotificationActionSheet } from '@/components/notifications/notification-action-sheet';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { ListSkeleton } from '@/components/ui/skeleton';
import { useListEndHaptic } from '@/hooks/use-list-end-haptic';
import { formatRelativeTime } from '@/lib/format';
import {
  deleteNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  notificationKeys,
  type AppNotification,
  type NotificationType,
} from '@/lib/queries/notifications';
import { useAppTheme } from '@/lib/theme-context';

const DELETE_SLOT = 72;
const DELETE_BTN = 44;
const OPEN_THRESHOLD = 36;

function typeMeta(
  type: NotificationType,
  colors: ReturnType<typeof useAppTheme>['colors']
): {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
} {
  switch (type) {
    case 'expired':
    case 'expiring_today':
      return { icon: 'alert-circle', color: colors.statusExpired };
    case 'expiring_3d':
    case 'expiring_7d':
      return { icon: 'time', color: colors.statusExpiring };
    case 'due_payment':
      return { icon: 'notifications', color: colors.muted };
    case 'birthday':
      return { icon: 'gift', color: colors.statusActive };
    case 'backup_completed':
      return { icon: 'cloud-done', color: '#0EA5E9' };
    default:
      return { icon: 'notifications', color: colors.muted };
  }
}

function NotificationRow({
  item,
  onPress,
  onDelete,
}: {
  item: AppNotification;
  onPress: () => void;
  onDelete: () => void;
}) {
  const { colors, isDark } = useAppTheme();
  const meta = typeMeta(item.type, colors);
  const unread = !item.is_read;
  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);
  const pressed = useSharedValue(0);
  const pressOverlay = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';

  const close = useCallback(() => {
    translateX.value = withTiming(0);
  }, [translateX]);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-10, 10])
    .onBegin(() => {
      pressed.value = withTiming(0, { duration: 80 });
      startX.value = translateX.value;
    })
    .onUpdate((e) => {
      const next = startX.value + e.translationX;
      translateX.value = Math.min(0, Math.max(-DELETE_SLOT, next));
    })
    .onEnd(() => {
      if (translateX.value < -OPEN_THRESHOLD) {
        translateX.value = withTiming(-DELETE_SLOT);
      } else {
        translateX.value = withTiming(0);
      }
    });

  const tap = Gesture.Tap()
    .onBegin(() => {
      pressed.value = withTiming(1, { duration: 80 });
    })
    .onFinalize(() => {
      pressed.value = withTiming(0, { duration: 140 });
    })
    .onEnd(() => {
      if (translateX.value < -OPEN_THRESHOLD / 2) {
        runOnJS(close)();
        return;
      }
      runOnJS(onPress)();
    });

  const composed = Gesture.Exclusive(pan, tap);

  const rowStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      {
        scale: interpolate(pressed.value, [0, 1], [1, 0.985], Extrapolation.CLAMP),
      },
    ],
  }));

  const pressStyle = useAnimatedStyle(() => ({
    opacity: pressed.value,
  }));

  return (
    <View
      style={{
        marginBottom: 10,
        borderRadius: 16,
        overflow: 'hidden',
        backgroundColor: colors.bg,
      }}
    >
      {/* Behind the card — only revealed when the row slides left */}
      <View
        style={{
          position: 'absolute',
          right: 0,
          top: 0,
          bottom: 0,
          width: DELETE_SLOT,
          zIndex: 0,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Delete notification"
          onPress={onDelete}
          style={{
            height: DELETE_BTN,
            width: DELETE_BTN,
            borderRadius: DELETE_BTN / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.primary,
          }}
        >
          <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
        </Pressable>
      </View>

      <GestureDetector gesture={composed}>
        <Animated.View
          style={[
            {
              zIndex: 1,
              width: '100%',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              borderRadius: 16,
              paddingVertical: 14,
              paddingHorizontal: 14,
              backgroundColor: colors.card,
              overflow: 'hidden',
            },
            rowStyle,
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundColor: pressOverlay,
              },
              pressStyle,
            ]}
          />
          <View
            style={{
              height: 40,
              width: 40,
              borderRadius: 20,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: `${meta.color}22`,
            }}
          >
            <Ionicons name={meta.icon} size={20} color={meta.color} />
          </View>

          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text
                style={{
                  flex: 1,
                  fontFamily: unread ? 'Poppins_600SemiBold' : 'Poppins_500Medium',
                  fontSize: 14,
                  color: unread ? colors.text : colors.muted,
                }}
                numberOfLines={1}
              >
                {item.title}
              </Text>
              {unread ? (
                <View
                  accessibilityLabel="Unread"
                  style={{
                    height: 8,
                    width: 8,
                    borderRadius: 4,
                    backgroundColor: colors.primary,
                    flexShrink: 0,
                  }}
                />
              ) : null}
            </View>
            <Text
              style={{
                marginTop: 2,
                fontFamily: 'Poppins_400Regular',
                fontSize: 13,
                color: colors.muted,
              }}
              numberOfLines={2}
            >
              {item.body}
            </Text>
            <Text
              style={{
                marginTop: 6,
                fontFamily: 'Poppins_400Regular',
                fontSize: 11,
                color: colors.muted,
              }}
            >
              {formatRelativeTime(item.created_at)}
            </Text>
          </View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const onListEndHaptic = useListEndHaptic();
  const [active, setActive] = useState<AppNotification | null>(null);

  const { data = [], isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: notificationKeys.list,
    queryFn: () => fetchNotifications(50),
  });

  const markOne = useMutation({
    mutationFn: markNotificationRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });

  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });

  const removeOne = useMutation({
    mutationFn: deleteNotification,
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.list });
      const prev = queryClient.getQueryData<AppNotification[]>(notificationKeys.list);
      queryClient.setQueryData<AppNotification[]>(notificationKeys.list, (old) =>
        (old ?? []).filter((n) => n.id !== id)
      );
      return { prev };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(notificationKeys.list, ctx.prev);
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });

  const unreadCount = data.filter((n) => !n.is_read).length;

  async function onPressRow(item: AppNotification) {
    if (!item.is_read) {
      try {
        await markOne.mutateAsync(item.id);
      } catch {
        // still open actions even if mark-read fails
      }
    }
    setActive(item);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingBottom: 12,
          gap: 12,
        }}
      >
        <PressableHighlight
          onPress={() => router.back()}
          radius={20}
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </PressableHighlight>
        <Text
          style={{
            flex: 1,
            fontFamily: 'Poppins_700Bold',
            fontSize: 22,
            color: colors.text,
          }}
        >
          Notifications
        </Text>
        {unreadCount > 0 ? (
          <PressableHighlight
            onPress={() => markAll.mutate()}
            disabled={markAll.isPending}
            radius={8}
            style={{ paddingHorizontal: 6, paddingVertical: 4, flexShrink: 0 }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontFamily: 'Poppins_600SemiBold',
                fontSize: 11,
                color: colors.primary,
              }}
            >
              Mark all as read
            </Text>
          </PressableHighlight>
        ) : null}
      </View>

      {isLoading ? (
        <ListSkeleton count={10} />
      ) : error ? (
        <Pressable
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}
          onPress={() => void refetch()}
        >
          <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.primary }}>
            Couldn’t load notifications. Tap to retry.
          </Text>
        </Pressable>
      ) : (
        <FlatList
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: 32,
            flexGrow: 1,
          }}
          onScroll={onListEndHaptic}
          scrollEventThrottle={16}
          refreshing={isRefetching}
          onRefresh={() => void refetch()}
          ListEmptyComponent={
            <View
              style={{
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 80,
              }}
            >
              <Ionicons name="notifications-off-outline" size={40} color={colors.muted} />
              <Text
                style={{
                  marginTop: 12,
                  fontFamily: 'Poppins_500Medium',
                  fontSize: 15,
                  color: colors.muted,
                }}
              >
                No notifications yet
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <NotificationRow
              item={item}
              onPress={() => void onPressRow(item)}
              onDelete={() => removeOne.mutate(item.id)}
            />
          )}
        />
      )}

      <NotificationActionSheet
        notification={active}
        visible={!!active}
        onClose={() => setActive(null)}
      />
    </SafeAreaView>
  );
}
