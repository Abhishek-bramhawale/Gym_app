import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Dimensions, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, {
    ClipPath,
    Defs,
    G,
    Path,
    Stop,
    LinearGradient as SvgGradient,
} from 'react-native-svg';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { darkenHex, lightenHex } from '@/lib/color-utils';
import { greetingIST } from '@/lib/ist';
import { ensureNotificationsRealtime } from '@/lib/notifications-realtime';
import { loadOwnerProfile } from '@/lib/owner-profile';
import { fetchUnreadCount, notificationKeys } from '@/lib/queries/notifications';
import { forceStatusBarStyle } from '@/lib/status-bar';
import { useAppTheme } from '@/lib/theme-context';

const SCREEN_W = Dimensions.get('window').width;
const HERO_CONTENT_H = 118;

/** Shared layout so home scroll can tuck cards under the transparent curve. */
export function useDashboardHeroLayout() {
  const insets = useSafeAreaInsets();
  const curve = Math.round(SCREEN_W * 0.055);
  const bannerH = insets.top + HERO_CONTENT_H + curve;
  const greetingOverlap = curve + 58;
  // Rest below the full curve (incl. center dip); scroll still tucks under transparent corners
  const contentPadTop = bannerH + 10;
  return { bannerH, curve, greetingOverlap, contentPadTop };
}

/**
 * Mock-matched hero:
 * - Continuous gentle full-width elliptical bottom (no deep bowl / flat shoulders)
 * - L→R black → vibrant crimson
 * - Soft smoke wisps (low opacity)
 * - Corner cutouts are transparent so dashboard cards show through behind the curve
 */
function HeroBannerSvg({
  width,
  height,
  curve,
  primary,
}: {
  width: number;
  height: number;
  curve: number;
  primary: string;
}) {
  const sideY = height - curve;
  // Gentle continuous arc across full width
  const path = [
    `M0,0`,
    `L${width},0`,
    `L${width},${sideY}`,
    `A${width / 2} ${curve} 0 0 1 0,${sideY}`,
    `Z`,
  ].join(' ');

  const mid = darkenHex(primary, 0.35);
  const deep = darkenHex(primary, 0.55);
  const tip = lightenHex(primary, 0.08);

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <SvgGradient id="heroLR" x1="0%" y1="30%" x2="100%" y2="70%">
          <Stop offset="0%" stopColor="#0A0A0A" />
          <Stop offset="25%" stopColor={darkenHex(primary, 0.75)} />
          <Stop offset="50%" stopColor={deep} />
          <Stop offset="75%" stopColor={mid} />
          <Stop offset="100%" stopColor={tip} />
        </SvgGradient>
      </Defs>

      <ClipPath id="heroClip">
        <Path d={path} />
      </ClipPath>

      {/* Red shape only — corners stay transparent (no gray/white fill) */}
      <Path d={path} fill="url(#heroLR)" />

      {/* Smoke clipped to red shape */}
      <G opacity={0.4} clipPath="url(#heroClip)">
        <Path
          d={`M0 ${height * 0.45}
              C${width * 0.16} ${height * 0.3}, ${width * 0.24} ${height * 0.62}, ${width * 0.38} ${height * 0.48}
              C${width * 0.24} ${height * 0.72}, ${width * 0.1} ${height * 0.84}, 0 ${height * 0.95}
              Z`}
          fill="#000"
        />
        <Path
          d={`M${width * 0.42} ${height * 0.5}
              C${width * 0.58} ${height * 0.28}, ${width * 0.72} ${height * 0.64}, ${width * 0.88} ${height * 0.36}
              C${width * 0.94} ${height * 0.26}, ${width * 0.98} ${height * 0.46}, ${width} ${height * 0.32}
              L${width} ${height}
              L${width * 0.48} ${height}
              C${width * 0.42} ${height * 0.74}, ${width * 0.38} ${height * 0.6}, ${width * 0.42} ${height * 0.5}
              Z`}
          fill="#000"
        />
        <Path
          d={`M${width * 0.5} ${height * 0.26}
              C${width * 0.64} ${height * 0.12}, ${width * 0.8} ${height * 0.34}, ${width * 0.95} ${height * 0.16}
              C${width * 0.82} ${height * 0.32}, ${width * 0.62} ${height * 0.38}, ${width * 0.52} ${height * 0.32}
              Z`}
          fill="#120404"
        />
        <Path
          d={`M${width * 0.44} ${height * 0.42}
              C${width * 0.6} ${height * 0.28}, ${width * 0.76} ${height * 0.5}, ${width * 0.96} ${height * 0.3}`}
          stroke="rgba(0,0,0,0.35)"
          strokeWidth={2}
          fill="none"
        />
        <Path
          d={`M${width * 0.52} ${height * 0.58}
              C${width * 0.68} ${height * 0.46}, ${width * 0.84} ${height * 0.68}, ${width} ${height * 0.5}`}
          stroke="rgba(0,0,0,0.28)"
          strokeWidth={1.5}
          fill="none"
        />
      </G>
    </Svg>
  );
}

export function DashboardHero() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const greeting = greetingIST();
  const showSun = greeting !== 'Good evening';
  const [avatarUri, setAvatarUri] = useState<string | null>(null);

  // Icon-only infinite loop (sun spins + pulses; moon gently rocks)
  const iconSpin = useSharedValue(0);
  const iconPulse = useSharedValue(0);

  useEffect(() => {
    iconPulse.value = withRepeat(
      withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true
    );
    iconSpin.value = showSun
      ? withRepeat(withTiming(1, { duration: 10000, easing: Easing.linear }), -1, false)
      : withRepeat(
          withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
          -1,
          true
        );
  }, [iconPulse, iconSpin, showSun]);

  const greetingIconAnim = useAnimatedStyle(() => {
    if (showSun) {
      return {
        transform: [
          { rotate: `${interpolate(iconSpin.value, [0, 1], [0, 360])}deg` },
          { scale: interpolate(iconPulse.value, [0, 1], [1, 1.1]) },
        ],
      };
    }
    return {
      transform: [
        { rotate: `${interpolate(iconSpin.value, [0, 1], [-14, 14])}deg` },
        { scale: interpolate(iconPulse.value, [0, 1], [1, 1.06]) },
      ],
    };
  });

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
      // Dark hero needs light status-bar icons; restore theme style on leave
      forceStatusBarStyle('light');
      return () => forceStatusBarStyle(null);
    }, [refreshAvatar])
  );

  const badgeLabel = unread > 99 ? '99+' : String(unread);

  const { bannerH, curve, greetingOverlap } = useDashboardHeroLayout();

  const iconBtn = {
    height: 40,
    width: 40,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
    backgroundColor: 'rgba(255,255,255,0.08)',
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        width: SCREEN_W,
        height: bannerH,
        backgroundColor: 'transparent',
        zIndex: 2,
      }}
    >
      <HeroBannerSvg
        width={SCREEN_W}
        height={bannerH}
        curve={curve}
        primary={colors.primary}
      />

      <View
        style={{
          paddingTop: insets.top + 8,
          paddingHorizontal: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 }}>
          <Image
            source={require('@/assets/images/logo.png')}
            style={{ width: 42, height: 42, borderRadius: 21 }}
            contentFit="cover"
          />
          <Text style={styles.brand} numberOfLines={1}>
            HI-FI FITNESS
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <PressableHighlight
            onPress={toggleTheme}
            accessibilityRole="button"
            accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            radius={20}
            style={iconBtn}
          >
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={20}
              color="#FFFFFF"
            />
          </PressableHighlight>

          <View style={{ position: 'relative', height: 40, width: 40 }}>
            <PressableHighlight
              accessibilityRole="button"
              accessibilityLabel={
                unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
              }
              radius={20}
              style={iconBtn}
              onPress={() => router.push('/notifications')}
            >
              <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
            </PressableHighlight>
            {unread > 0 ? (
              <View
                pointerEvents="none"
                style={[styles.badge, { zIndex: 2, backgroundColor: colors.primary }]}
              >
                <Text style={styles.badgeText}>{badgeLabel}</Text>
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
              style={styles.avatar}
              contentFit="cover"
            />
          </PressableHighlight>
        </View>
      </View>

      <View
        style={[
          styles.greetingCard,
          {
            backgroundColor: colors.card,
            position: 'absolute',
            left: 24,
            right: 24,
            top: bannerH - greetingOverlap,
          },
        ]}
      >
        <Animated.View
          style={[
            styles.greetingIcon,
            { backgroundColor: showSun ? '#FBBF24' : '#7C6CF0' },
            greetingIconAnim,
          ]}
        >
          <Ionicons name={showSun ? 'sunny' : 'moon'} size={16} color="#FFFFFF" />
        </Animated.View>
        <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 13, color: colors.text }}>
          {greeting}, Owner
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 16,
    color: '#FFFFFF',
    letterSpacing: 0.4,
  },
  badge: {
    position: 'absolute',
    right: -3,
    top: -3,
    height: 18,
    minWidth: 18,
    paddingHorizontal: 4,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#1A0808',
  },
  badgeText: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 9,
    color: '#FFFFFF',
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  greetingCard: {
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
    zIndex: 2,
  },
  greetingIcon: {
    height: 32,
    width: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
