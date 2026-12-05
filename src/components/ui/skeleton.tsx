import { useEffect, type ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useAppTheme } from '@/lib/theme-context';

export function SkeletonPulse({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const opacity = useSharedValue(0.45);

  useEffect(() => {
    opacity.value = withRepeat(withTiming(1, { duration: 850 }), -1, true);
  }, [opacity]);

  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

export function Bone({
  width,
  height,
  radius = 8,
  style,
}: {
  width: number | `${number}%`;
  height: number;
  radius?: number;
  style?: ViewStyle;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: colors.elevated,
        },
        style,
      ]}
    />
  );
}

/** Generic list-row skeleton (payments, notifications, plans). */
export function ListRowSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 20,
        paddingVertical: 14,
        paddingHorizontal: 14,
        backgroundColor: colors.card,
        gap: 12,
      }}
    >
      <Bone width={44} height={44} radius={22} />
      <View style={{ flex: 1, gap: 8 }}>
        <Bone width="60%" height={13} />
        <Bone width="40%" height={11} />
      </View>
      <Bone width={56} height={14} />
    </View>
  );
}

export function ListSkeleton({ count = 8 }: { count?: number }) {
  return (
    <SkeletonPulse style={{ paddingHorizontal: 16, paddingTop: 8 }}>
      {Array.from({ length: count }).map((_, i) => (
        <ListRowSkeleton key={`ls-${i}`} />
      ))}
    </SkeletonPulse>
  );
}

/** Home dashboard placeholder (parent already provides horizontal padding). */
export function HomeSkeleton() {
  const { colors } = useAppTheme();
  return (
    <SkeletonPulse style={{ paddingBottom: 40, marginTop: 8 }}>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
        {[0, 1, 2].map((i) => (
          <View
            key={i}
            style={{
              flex: 1,
              borderRadius: 20,
              backgroundColor: colors.card,
              padding: 14,
              gap: 10,
            }}
          >
            <Bone width={36} height={36} radius={12} />
            <Bone width="70%" height={12} />
            <Bone width="50%" height={18} />
          </View>
        ))}
      </View>
      <Bone width={140} height={16} radius={6} style={{ marginBottom: 12 }} />
      <Bone width="100%" height={140} radius={20} style={{ marginBottom: 16 }} />
      <Bone width={160} height={16} radius={6} style={{ marginBottom: 12 }} />
      {[0, 1, 2].map((i) => (
        <ListRowSkeleton key={`hs-${i}`} />
      ))}
    </SkeletonPulse>
  );
}

/** Member profile page placeholder. */
export function MemberProfileSkeleton() {
  const { colors } = useAppTheme();
  return (
    <SkeletonPulse style={{ flex: 1, paddingHorizontal: 16, paddingTop: 8 }}>
      <View style={{ alignItems: 'center', marginBottom: 20 }}>
        <Bone width={120} height={120} radius={60} style={{ marginBottom: 14 }} />
        <Bone width={180} height={22} radius={8} style={{ marginBottom: 10 }} />
        <Bone width={110} height={22} radius={999} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-evenly', marginBottom: 20 }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ alignItems: 'center' }}>
            <Bone width={56} height={56} radius={28} style={{ marginBottom: 8 }} />
            <Bone width={48} height={10} radius={6} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ flex: 1 }}>
            <Bone width="100%" height={36} radius={999} />
          </View>
        ))}
      </View>
      <View
        style={{
          borderRadius: 24,
          backgroundColor: colors.card,
          padding: 16,
          marginBottom: 16,
          gap: 14,
        }}
      >
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Bone width={36} height={36} radius={18} />
            <Bone width={72} height={12} radius={6} />
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Bone width={100} height={12} radius={6} />
            </View>
          </View>
        ))}
      </View>
      <View style={{ borderRadius: 24, backgroundColor: colors.card, padding: 16 }}>
        <Bone width={140} height={16} radius={6} style={{ marginBottom: 14 }} />
        <Bone width="100%" height={12} radius={6} style={{ marginBottom: 10 }} />
        <Bone width="70%" height={12} radius={6} />
      </View>
    </SkeletonPulse>
  );
}

/** Receipt / detail card placeholder. */
export function DetailCardSkeleton() {
  const { colors } = useAppTheme();
  return (
    <SkeletonPulse style={{ flex: 1, padding: 16, justifyContent: 'center' }}>
      <View
        style={{
          borderRadius: 24,
          backgroundColor: colors.card,
          padding: 20,
          gap: 14,
        }}
      >
        <Bone width={80} height={80} radius={16} style={{ alignSelf: 'center', marginBottom: 8 }} />
        <Bone width="50%" height={18} radius={6} style={{ alignSelf: 'center' }} />
        <Bone width="70%" height={14} radius={6} style={{ alignSelf: 'center', marginBottom: 12 }} />
        {[0, 1, 2, 3, 4].map((i) => (
          <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Bone width={90} height={12} />
            <Bone width={110} height={12} />
          </View>
        ))}
      </View>
    </SkeletonPulse>
  );
}

/** Settings-style form page placeholder. */
export function FormPageSkeleton() {
  const { colors } = useAppTheme();
  return (
    <SkeletonPulse style={{ paddingHorizontal: 16, paddingTop: 12 }}>
      <View style={{ alignItems: 'center', marginBottom: 24 }}>
        <Bone width={96} height={96} radius={24} style={{ marginBottom: 12 }} />
        <Bone width={120} height={12} />
      </View>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ marginBottom: 16 }}>
          <Bone width={90} height={12} style={{ marginBottom: 8 }} />
          <View
            style={{
              height: 48,
              borderRadius: 16,
              backgroundColor: colors.card,
            }}
          />
        </View>
      ))}
      <Bone width="100%" height={48} radius={999} style={{ marginTop: 8 }} />
    </SkeletonPulse>
  );
}
