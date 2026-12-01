import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

type Props = {
  ready: boolean;
  onFinish: () => void;
};

export function BrandedSplash({ ready, onFinish }: Props) {
  const logoScale = useSharedValue(0.55);
  const logoOpacity = useSharedValue(0);
  const glowOpacity = useSharedValue(0);
  const glowScale = useSharedValue(0.8);
  const shineX = useSharedValue(-160);
  const shineOpacity = useSharedValue(0);
  const overlayOpacity = useSharedValue(1);

  useEffect(() => {
    logoOpacity.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
    logoScale.value = withSequence(
      withTiming(1.08, { duration: 720, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 280, easing: Easing.inOut(Easing.quad) })
    );

    glowOpacity.value = withSequence(
      withTiming(0.55, { duration: 500 }),
      withTiming(0.25, { duration: 700 })
    );
    glowScale.value = withTiming(1.15, { duration: 900, easing: Easing.out(Easing.cubic) });

    shineOpacity.value = withDelay(380, withTiming(1, { duration: 120 }));
    shineX.value = withDelay(
      380,
      withTiming(170, { duration: 850, easing: Easing.inOut(Easing.cubic) }, () => {
        shineOpacity.value = withTiming(0, { duration: 180 });
      })
    );
  }, [glowOpacity, glowScale, logoOpacity, logoScale, shineOpacity, shineX]);

  useEffect(() => {
    if (!ready) return;

    overlayOpacity.value = withDelay(
      700,
      withTiming(0, { duration: 420, easing: Easing.in(Easing.cubic) }, (finished) => {
        if (finished) runOnJS(onFinish)();
      })
    );
  }, [ready, overlayOpacity, onFinish]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: glowScale.value }],
  }));

  const shineStyle = useAnimatedStyle(() => ({
    opacity: shineOpacity.value,
    transform: [{ translateX: shineX.value }, { rotate: '28deg' }],
  }));

  return (
    <Animated.View style={[styles.overlay, overlayStyle]} pointerEvents="none">
      <View style={styles.center}>
        <Animated.View style={[styles.glow, glowStyle]} />
        <Animated.View style={[styles.logoWrap, logoStyle]}>
          <Image
            source={require('@/assets/images/logo.png')}
            style={styles.logo}
            contentFit="contain"
          />
          <Animated.View style={[styles.shine, shineStyle]} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  center: {
    width: 240,
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(224, 48, 30, 0.28)',
  },
  logoWrap: {
    width: 180,
    height: 180,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 90,
  },
  logo: {
    width: 180,
    height: 180,
  },
  shine: {
    position: 'absolute',
    width: 36,
    height: 220,
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
});
