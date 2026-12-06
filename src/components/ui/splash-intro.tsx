import { Image } from 'expo-image';
import * as NavigationBar from 'expo-navigation-bar';
import type { NavigationBarStyle } from 'expo-navigation-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Dimensions,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Polygon } from 'react-native-svg';

// ─── config (tweak here) ────────────────────────────────────────────────────
const BG = '#000000';
const RED = '#E40D06';
const LOGO = require('@/assets/images/logo-splash.png');

const CFG = {
  logoWidthRatio: 0.66,

  // 1) Red block — grow from bottom-center, hold, then lift out
  blockGrowMs: 550, // 0.00 → 0.55
  blockHoldMs: 100, // 0.55 → 0.65
  blockExitMs: 550, // 0.65 → 1.20

  // 2) Logo — slow grow + settle (NOT a snap)
  logoDelayMs: 950, // starts 0.95s
  logoGrowMs: 1000, // 0.95 → 1.95  scale 0.10 → 1.07
  logoSettleMs: 450, // 1.95 → 2.40  scale 1.07 → 1.00
  logoOpacityMs: 950, // 0.95 → 1.90
  logoStartScale: 0.1,
  logoPeakScale: 1.07,
  logoEndScale: 1.0,

  // 3) Rays — one burst behind logo (static SVG, animate container only)
  raysDelayMs: 1850, // 1.85s
  raysMs: 800, // 1.85 → 2.65
  raysCount: 24,
  raysStartGapPx: 8,
  raysLenMinFactor: 0.3, // × logo diameter
  raysLenMaxFactor: 1.5,
  raysMaxWidthMin: 14,
  raysMaxWidthMax: 28,
  raysScaleFrom: 0.3,
  raysScaleTo: 1.4,
  raysSeed: 0x41f1,

  // 4) Hold then whole-overlay fade
  holdStartMs: 2650, // 2.65s (rays/logo settled)
  holdMs: 500, // settle beat before overlay fade (was 1350)
  fadeMs: 250,
  reduceMotionHoldMs: 500,
} as const;

const BLOCK_GROW_END = CFG.blockGrowMs;
const BLOCK_EXIT_START = CFG.blockGrowMs + CFG.blockHoldMs;
const BLOCK_EXIT_END = BLOCK_EXIT_START + CFG.blockExitMs;

const LOGO_GROW_END = CFG.logoDelayMs + CFG.logoGrowMs;
const LOGO_SETTLE_END = LOGO_GROW_END + CFG.logoSettleMs;
const LOGO_OPACITY_END = CFG.logoDelayMs + CFG.logoOpacityMs;

const RAYS_END = CFG.raysDelayMs + CFG.raysMs;

const TOTAL_MS = CFG.holdStartMs + CFG.holdMs;
const FAILSAFE_MS = TOTAL_MS + 2500;

const EASE_OUT_CUBIC = Easing.out(Easing.cubic);
const EASE_IN_OUT = Easing.inOut(Easing.cubic);
const EASE_LINEAR = Easing.linear;

type NavBarSnapshot = {
  backgroundColor?: string;
  buttonStyle?: string;
  style?: NavigationBarStyle;
};

async function applyAndroidSplashNavBar(): Promise<NavBarSnapshot> {
  const snapshot: NavBarSnapshot = {};
  if (Platform.OS !== 'android') return snapshot;
  try {
    const bar = NavigationBar as typeof NavigationBar & {
      getBackgroundColorAsync?: () => Promise<string>;
      setBackgroundColorAsync?: (color: string) => Promise<void>;
      getButtonStyleAsync?: () => Promise<string>;
      setButtonStyleAsync?: (style: string) => Promise<void>;
    };
    if (typeof bar.getBackgroundColorAsync === 'function') {
      snapshot.backgroundColor = await bar.getBackgroundColorAsync();
    }
    if (typeof bar.setBackgroundColorAsync === 'function') {
      await bar.setBackgroundColorAsync('#000000');
    }
    if (typeof bar.getButtonStyleAsync === 'function') {
      snapshot.buttonStyle = await bar.getButtonStyleAsync();
    }
    if (typeof bar.setButtonStyleAsync === 'function') {
      await bar.setButtonStyleAsync('light');
    }
    snapshot.style = 'auto';
    NavigationBar.setStyle('light');
  } catch {
    // overlay still covers nav when edge-to-edge
  }
  return snapshot;
}

async function restoreAndroidNavBar(snapshot: NavBarSnapshot) {
  if (Platform.OS !== 'android') return;
  try {
    const bar = NavigationBar as typeof NavigationBar & {
      setBackgroundColorAsync?: (color: string) => Promise<void>;
      setButtonStyleAsync?: (style: string) => Promise<void>;
    };
    if (snapshot.backgroundColor && typeof bar.setBackgroundColorAsync === 'function') {
      await bar.setBackgroundColorAsync(snapshot.backgroundColor);
    }
    if (snapshot.buttonStyle && typeof bar.setButtonStyleAsync === 'function') {
      await bar.setButtonStyleAsync(snapshot.buttonStyle);
    }
    NavigationBar.setStyle(snapshot.style ?? 'auto');
  } catch {
    // ignore
  }
}

/** Deterministic PRNG (mulberry32) */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function waitTwoFrames(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve());
    });
  });
}

function easeLocal(
  tMs: number,
  start: number,
  end: number,
  easing: (x: number) => number
): number {
  'worklet';
  const raw = interpolate(tMs, [start, end], [0, 1], Extrapolation.CLAMP);
  return easing(raw);
}

// ─── session gate ───────────────────────────────────────────────────────────
let splashConsumedThisSession = false;

const t0 = Date.now();
const log = (msg: string, extra?: Record<string, unknown>) => {
  console.log(`[SplashIntro +${Date.now() - t0}ms] ${msg}`, extra ?? '');
};

type Props = {
  bootReady: boolean;
  routeReady: boolean;
  onFinish: () => void;
};

type Size = { width: number; height: number };

type RaySpec = {
  points: string;
};

function buildRays(logoSize: number, containerSize: number): RaySpec[] {
  const rnd = mulberry32(CFG.raysSeed);
  const cx = containerSize / 2;
  const cy = containerSize / 2;
  const logoRadius = logoSize / 2;
  const logoDiameter = logoSize;

  return Array.from({ length: CFG.raysCount }, (_, i) => {
    const base = (i / CFG.raysCount) * Math.PI * 2;
    const jitter = (rnd() - 0.5) * ((Math.PI * 2) / CFG.raysCount) * 0.45;
    const angle = base + jitter;
    const lenF =
      CFG.raysLenMinFactor + rnd() * (CFG.raysLenMaxFactor - CFG.raysLenMinFactor);
    const length = logoDiameter * lenF;
    const halfW =
      (CFG.raysMaxWidthMin + rnd() * (CFG.raysMaxWidthMax - CFG.raysMaxWidthMin)) / 2;

    const innerR = logoRadius + CFG.raysStartGapPx;
    const outerR = innerR + length;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const px = -sin;
    const py = cos;

    // Pointed inner tip, wide outer base → tapered spike
    const tipX = cx + cos * innerR;
    const tipY = cy + sin * innerR;
    const o1x = cx + cos * outerR + px * halfW;
    const o1y = cy + sin * outerR + py * halfW;
    const o2x = cx + cos * outerR - px * halfW;
    const o2y = cy + sin * outerR - py * halfW;

    return {
      points: `${tipX},${tipY} ${o1x},${o1y} ${o2x},${o2y}`,
    };
  });
}

export function SplashIntro({ bootReady, routeReady, onFinish }: Props) {
  const [size, setSize] = useState<Size | null>(null);

  const progress = useSharedValue(0);
  const overlayOpacity = useSharedValue(1);
  const animating = useSharedValue(0);
  /** Measured height mirrored for UI-thread exit distance (set once in onLayout). */
  const measuredH = useSharedValue(0);

  const bootReadyRef = useRef(bootReady);
  const routeReadyRef = useRef(routeReady);
  const animDoneRef = useRef(false);
  const finishingRef = useRef(false);
  const nativeHiddenRef = useRef(false);
  const logoLoadedRef = useRef(false);
  const svgMountedRef = useRef(false);
  const sizeReadyRef = useRef(false);
  const startedRef = useRef(false);
  const navSnapshotRef = useRef<NavBarSnapshot>({});

  const logoSize = size ? size.width * CFG.logoWidthRatio : 0;
  const raysBox = size ? Math.ceil(Math.max(size.width, size.height) * 2) : 0;

  const rays = useMemo<RaySpec[]>(() => {
    if (!size || logoSize <= 0 || raysBox <= 0) return [];
    return buildRays(logoSize, raysBox);
  }, [logoSize, raysBox, size]);

  useEffect(() => {
    log('overlay mount');
    const win = Dimensions.get('window');
    console.log('[splash] window size at mount', {
      width: win.width,
      height: win.height,
    });
    void applyAndroidSplashNavBar().then((snap) => {
      navSnapshotRef.current = snap;
    });
    return () => {
      void restoreAndroidNavBar(navSnapshotRef.current);
    };
  }, []);

  // Dev-only slow-frame meter (console.log is worklet-safe)
  useFrameCallback((frame) => {
    'worklet';
    if (!__DEV__) return;
    if (animating.value < 0.5) return;
    const dt = frame.timeSincePreviousFrame;
    if (dt != null && dt > 24) {
      console.log(
        `[splash] slow frame t=${Math.round(progress.value)} dt=${Math.round(dt)}`
      );
    }
  }, true);

  const hideNativeSplash = useCallback(() => {
    if (nativeHiddenRef.current) return;
    nativeHiddenRef.current = true;
    log('native splash hideAsync');
    void SplashScreen.hideAsync().catch(() => {});
  }, []);

  const complete = useCallback(() => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    animating.value = 0;
    if (!__DEV__) splashConsumedThisSession = true;
    hideNativeSplash();
    log('overlay fade start');
    void restoreAndroidNavBar(navSnapshotRef.current);
    overlayOpacity.value = withTiming(
      0,
      { duration: CFG.fadeMs, easing: EASE_OUT_CUBIC },
      (finished) => {
        if (finished) {
          runOnJS(log)('overlay removed');
          runOnJS(onFinish)();
        }
      }
    );
  }, [animating, hideNativeSplash, onFinish, overlayOpacity]);

  const tryComplete = useCallback(() => {
    if (finishingRef.current) return;
    if (!animDoneRef.current || !bootReadyRef.current || !routeReadyRef.current) {
      return;
    }
    complete();
  }, [complete]);

  const markAnimDone = useCallback(() => {
    if (animDoneRef.current) return;
    animDoneRef.current = true;
    animating.value = 0;
    log('hold finished');
    tryComplete();
  }, [animating, tryComplete]);

  const forceFinish = useCallback(() => {
    log('forceFinish');
    animDoneRef.current = true;
    bootReadyRef.current = true;
    routeReadyRef.current = true;
    animating.value = 0;
    complete();
  }, [animating, complete]);

  useEffect(() => {
    bootReadyRef.current = bootReady;
    tryComplete();
  }, [bootReady, tryComplete]);

  useEffect(() => {
    routeReadyRef.current = routeReady;
    if (routeReady) log('first route layout');
    tryComplete();
  }, [routeReady, tryComplete]);

  useEffect(() => {
    if (__DEV__) return;
    if (!splashConsumedThisSession) return;
    hideNativeSplash();
    onFinish();
  }, [hideNativeSplash, onFinish]);

  const runTimeline = useCallback(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    log('timeline start', { totalMs: TOTAL_MS });

    progress.value = 0;
    animating.value = 1;

    // ONE linear driver — every style derives via interpolate.
    // runOnJS only once at the end (hold complete).
    progress.value = withTiming(
      TOTAL_MS,
      { duration: TOTAL_MS, easing: EASE_LINEAR },
      (finished) => {
        if (finished) {
          runOnJS(markAnimDone)();
        }
      }
    );
  }, [animating, markAnimDone, progress]);

  const maybeStart = useCallback(() => {
    if (startedRef.current) return;
    if (!logoLoadedRef.current || !svgMountedRef.current || !sizeReadyRef.current) {
      return;
    }

    void (async () => {
      const reduce = await AccessibilityInfo.isReduceMotionEnabled();
      if (startedRef.current) return;

      if (Platform.OS === 'web' || reduce) {
        startedRef.current = true;
        log('reduce motion / web → static logo');
        // Jump past block exit so red is opacity 0; logo at end scale
        progress.value = TOTAL_MS;
        animating.value = 0;
        setTimeout(() => markAnimDone(), CFG.reduceMotionHoldMs);
        return;
      }

      // Pre-warm: 2 rAF ticks after logo load + SVG mount + layout
      await waitTwoFrames();
      if (startedRef.current) return;
      runTimeline();
    })();
  }, [animating, markAnimDone, progress, runTimeline]);

  useEffect(() => {
    if (!__DEV__ && splashConsumedThisSession) return;
    const t = setTimeout(() => {
      if (!finishingRef.current) forceFinish();
    }, FAILSAFE_MS);
    return () => clearTimeout(t);
  }, [forceFinish]);

  const onOverlayLayout = useCallback(
    (e: { nativeEvent: { layout: { width: number; height: number } } }) => {
      const { width, height } = e.nativeEvent.layout;
      if (width <= 0 || height <= 0) return;
      if (sizeReadyRef.current) return;

      sizeReadyRef.current = true;
      measuredH.value = height;
      setSize({ width, height });

      const win = Dimensions.get('window');
      console.log('[splash] measured overlay size', { width, height });
      console.log('[splash] window size', {
        width: win.width,
        height: win.height,
      });
      console.log('[splash] logo center target', {
        x: width / 2,
        y: height / 2,
        note: 'flex absoluteFill alignItems/justifyContent center → logo center at height/2',
      });

      hideNativeSplash();
    },
    [hideNativeSplash, measuredH]
  );

  // After size is committed and children mount, try start
  useEffect(() => {
    if (!size) return;
    maybeStart();
  }, [size, maybeStart]);

  // ─── animated styles from single progress ─────────────────────────────────
  const blockStyle = useAnimatedStyle(() => {
    const t = progress.value;
    const h = measuredH.value;
    const grow = easeLocal(t, 0, BLOCK_GROW_END, EASE_OUT_CUBIC);
    const scale = interpolate(grow, [0, 1], [0.001, 1]);
    // Bottom-center origin: keep bottom edge planted while scale grows from view center
    const originFixY = (h / 2) * (1 - scale);

    const exitT = easeLocal(t, BLOCK_EXIT_START, BLOCK_EXIT_END, EASE_IN_OUT);
    const exitY = interpolate(exitT, [0, 1], [0, -(h + 4)]);

    const gone = t >= BLOCK_EXIT_END;

    return {
      opacity: gone ? 0 : 1,
      // Stop compositing after exit without setState mid-timeline
      display: gone ? 'none' : 'flex',
      transform: [
        { translateY: exitY + originFixY },
        { scaleX: scale },
        { scaleY: scale },
      ],
    };
  });

  const logoStyle = useAnimatedStyle(() => {
    const t = progress.value;

    let scale: number = CFG.logoStartScale;
    if (t >= CFG.logoDelayMs && t < LOGO_GROW_END) {
      const g = easeLocal(t, CFG.logoDelayMs, LOGO_GROW_END, EASE_OUT_CUBIC);
      scale = interpolate(g, [0, 1], [CFG.logoStartScale, CFG.logoPeakScale]);
    } else if (t >= LOGO_GROW_END) {
      const s = easeLocal(t, LOGO_GROW_END, LOGO_SETTLE_END, EASE_IN_OUT);
      scale = interpolate(s, [0, 1], [CFG.logoPeakScale, CFG.logoEndScale]);
    }

    const opacity =
      t < CFG.logoDelayMs
        ? 0
        : interpolate(
            easeLocal(t, CFG.logoDelayMs, LOGO_OPACITY_END, EASE_OUT_CUBIC),
            [0, 1],
            [0, 1]
          );

    return {
      opacity,
      transform: [{ scale }],
    };
  });

  const raysStyle = useAnimatedStyle(() => {
    const t = progress.value;
    if (t < CFG.raysDelayMs) {
      return { opacity: 0, transform: [{ scale: CFG.raysScaleFrom }] };
    }
    const local = easeLocal(t, CFG.raysDelayMs, RAYS_END, EASE_OUT_CUBIC);
    return {
      opacity: interpolate(local, [0, 0.15, 1], [1, 1, 0]),
      transform: [
        {
          scale: interpolate(local, [0, 1], [CFG.raysScaleFrom, CFG.raysScaleTo]),
        },
      ],
    };
  });

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  if (!__DEV__ && splashConsumedThisSession) {
    return null;
  }

  return (
    <Animated.View
      style={[styles.overlay, overlayStyle]}
      pointerEvents="none"
      onLayout={onOverlayLayout}
    >
      {size ? (
        <View style={styles.center} pointerEvents="none">
          {/* Rays — fill + flex-center so the square sits on the logo; animate only this layer */}
          <Animated.View
            style={[styles.raysLayer, raysStyle]}
            renderToHardwareTextureAndroid
            shouldRasterizeIOS
            onLayout={() => {
              if (svgMountedRef.current) return;
              svgMountedRef.current = true;
              log('rays svg mounted');
              maybeStart();
            }}
          >
            <Svg width={raysBox} height={raysBox}>
              {rays.map((ray, i) => (
                <Polygon key={i} points={ray.points} fill={RED} />
              ))}
            </Svg>
          </Animated.View>

          <Animated.View
            style={[
              styles.logoClip,
              { width: logoSize, height: logoSize, borderRadius: logoSize / 2 },
              logoStyle,
            ]}
            renderToHardwareTextureAndroid
            shouldRasterizeIOS
          >
            <Image
              source={LOGO}
              style={{ width: logoSize, height: logoSize }}
              contentFit="cover"
              cachePolicy="memory"
              priority="high"
              onLoad={() => {
                logoLoadedRef.current = true;
                log('logo loaded');
                maybeStart();
              }}
              onError={() => {
                logoLoadedRef.current = true;
                log('logo load error');
                forceFinish();
              }}
            />
          </Animated.View>
        </View>
      ) : null}

      {/* Red block — absoluteFill, transform-only; opacity 0 after exit */}
      {size ? (
        <Animated.View style={[styles.block, blockStyle]} pointerEvents="none" />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: BG,
    zIndex: 9999,
    elevation: 9999,
  },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  raysLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoClip: {
    overflow: 'hidden',
    backgroundColor: BG,
  },
  block: {
    ...StyleSheet.absoluteFill,
    backgroundColor: RED,
  },
});
