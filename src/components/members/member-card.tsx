import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { MemberAvatar } from '@/components/members/member-avatar';
import { openCall, openWhatsApp } from '@/lib/contact';
import { expiryCaption, planLabel } from '@/lib/member-status';
import { useAppTheme } from '@/lib/theme-context';
import type { MemberStatus, MemberWithMembership } from '@/types/members';

const ACTION_W = 76;
const OPEN = 64;
const THRESHOLD = 36;

type Props = {
  member: MemberWithMembership;
};

function statusMeta(status: MemberStatus, colors: ReturnType<typeof useAppTheme>['colors']) {
  switch (status) {
    case 'new':
      return { label: 'New', bg: '#3B82F6' };
    case 'active':
      return { label: 'Active', bg: '#2FA866' };
    case 'expiring':
      return { label: 'Expiring', bg: '#D4A017' };
    case 'expired':
      return { label: 'Expired', bg: '#E0301E' };
    default:
      return { label: '', bg: colors.elevated };
  }
}

export function MemberCard({ member }: Props) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const translateX = useSharedValue(0);
  const startX = useSharedValue(0);
  const status = statusMeta(member.status, colors);
  const showStatus = member.status !== 'none';
  const phone = member.phone;

  const reset = useCallback(() => {
    translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
  }, [translateX]);

  const doCall = useCallback(() => {
    reset();
    if (phone) openCall(phone);
  }, [phone, reset]);

  const doWhatsApp = useCallback(() => {
    reset();
    if (phone) openWhatsApp(phone);
  }, [phone, reset]);

  const openProfile = useCallback(() => {
    router.push(`/member/${member.id}` as `/member/${string}`);
  }, [member.id, router]);

  const pan = Gesture.Pan()
    .activeOffsetX([-12, 12])
    .failOffsetY([-10, 10])
    .onBegin(() => {
      startX.value = translateX.value;
    })
    .onUpdate((e) => {
      const next = startX.value + e.translationX;
      translateX.value = Math.max(-ACTION_W, Math.min(ACTION_W, next));
    })
    .onEnd(() => {
      if (translateX.value > THRESHOLD) {
        translateX.value = withSpring(OPEN, { damping: 16, stiffness: 200 });
      } else if (translateX.value < -THRESHOLD) {
        translateX.value = withSpring(-OPEN, { damping: 16, stiffness: 200 });
      } else {
        translateX.value = withSpring(0, { damping: 18, stiffness: 220 });
      }
    });

  const tap = Gesture.Tap().onEnd(() => {
    if (Math.abs(translateX.value) > THRESHOLD / 2) {
      runOnJS(reset)();
      return;
    }
    runOnJS(openProfile)();
  });

  const composed = Gesture.Exclusive(pan, tap);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const callRevealStyle = useAnimatedStyle(() => {
    const p = interpolate(translateX.value, [0, ACTION_W], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [{ scale: interpolate(p, [0, 1], [0.5, 1], Extrapolation.CLAMP) }],
    };
  });

  const waRevealStyle = useAnimatedStyle(() => {
    const p = interpolate(translateX.value, [0, -ACTION_W], [0, 1], Extrapolation.CLAMP);
    return {
      opacity: p,
      transform: [{ scale: interpolate(p, [0, 1], [0.5, 1], Extrapolation.CLAMP) }],
    };
  });

  const callBgStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, 16, ACTION_W], [0, 0.55, 1], Extrapolation.CLAMP),
  }));

  const waBgStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [0, -16, -ACTION_W], [0, 0.55, 1], Extrapolation.CLAMP),
  }));

  return (
    <View
      style={{
        marginBottom: 10,
        borderRadius: 20,
        overflow: 'hidden',
        backgroundColor: colors.bg,
      }}
    >
      {/* Swipe right → Call */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: ACTION_W,
            backgroundColor: '#55555A',
            alignItems: 'center',
            justifyContent: 'center',
          },
          callBgStyle,
        ]}
      >
        <Pressable onPress={doCall} hitSlop={8}>
          <Animated.View style={callRevealStyle}>
            <Ionicons name="call" size={24} color="#FFFFFF" />
          </Animated.View>
        </Pressable>
      </Animated.View>

      {/* Swipe left → WhatsApp */}
      <Animated.View
        style={[
          {
            position: 'absolute',
            right: 0,
            top: 0,
            bottom: 0,
            width: ACTION_W,
            backgroundColor: '#25D366',
            alignItems: 'center',
            justifyContent: 'center',
          },
          waBgStyle,
        ]}
      >
        <Pressable onPress={doWhatsApp} hitSlop={8}>
          <Animated.View style={waRevealStyle}>
            <Ionicons name="logo-whatsapp" size={26} color="#FFFFFF" />
          </Animated.View>
        </Pressable>
      </Animated.View>

      <GestureDetector gesture={composed}>
        <Animated.View
          style={[
            {
              zIndex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: 20,
              paddingVertical: 12,
              paddingHorizontal: 12,
              backgroundColor: colors.card,
            },
            cardStyle,
          ]}
        >
          <MemberAvatar name={member.full_name} uri={member.photo_url} size={48} />

          <View style={{ flex: 1, marginLeft: 12, marginRight: 8, justifyContent: 'center' }}>
            <Text
              style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.text }}
              numberOfLines={1}
            >
              {member.full_name}
            </Text>
            <Text
              style={{
                fontFamily: 'Poppins_400Regular',
                fontSize: 12,
                color: colors.muted,
                marginTop: 2,
              }}
              numberOfLines={1}
            >
              {planLabel(member)}
            </Text>
          </View>

          {showStatus ? (
            <View style={{ alignItems: 'flex-end', maxWidth: 120 }}>
              <View
                style={{
                  borderRadius: 999,
                  paddingHorizontal: 10,
                  paddingVertical: 3,
                  backgroundColor: status.bg,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Poppins_700Bold',
                    fontSize: 11,
                    color: '#FFFFFF',
                  }}
                >
                  {status.label}
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: 'Poppins_400Regular',
                  fontSize: 11,
                  color: colors.muted,
                  marginTop: 4,
                  textAlign: 'right',
                }}
                numberOfLines={1}
              >
                {expiryCaption(member)}
              </Text>
            </View>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

/** Compact skeleton matching the 2-row member card. */
export function MemberCardSkeleton() {
  const { colors } = useAppTheme();
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 850 }), -1, true);
  }, [opacity]);

  const shimmer = useAnimatedStyle(() => ({ opacity: opacity.value }));

  return (
    <Animated.View
      style={[
        {
          marginBottom: 10,
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: 20,
          paddingVertical: 12,
          paddingHorizontal: 12,
          backgroundColor: colors.card,
        },
        shimmer,
      ]}
    >
      <View
        style={{
          width: 48,
          height: 48,
          borderRadius: 24,
          backgroundColor: colors.elevated,
        }}
      />
      <View style={{ flex: 1, marginLeft: 12 }}>
        <View
          style={{
            height: 14,
            width: '55%',
            borderRadius: 6,
            backgroundColor: colors.elevated,
            marginBottom: 8,
          }}
        />
        <View
          style={{
            height: 11,
            width: '40%',
            borderRadius: 6,
            backgroundColor: colors.elevated,
          }}
        />
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <View
          style={{
            height: 22,
            width: 72,
            borderRadius: 999,
            backgroundColor: colors.elevated,
            marginBottom: 6,
          }}
        />
        <View
          style={{
            height: 10,
            width: 88,
            borderRadius: 6,
            backgroundColor: colors.elevated,
          }}
        />
      </View>
    </Animated.View>
  );
}
