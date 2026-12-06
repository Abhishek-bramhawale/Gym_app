import * as Haptics from 'expo-haptics';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useFloatingTabBarClearance } from '@/lib/floating-tab-bar';
import { useAppTheme } from '@/lib/theme-context';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const COLLAPSE_MS = 2000;
const ANIM_MS = 220;
/** List right inset while letters are showing */
export const ALPHABET_INDEX_GUTTER_EXPANDED = 26;
/** List right inset while collapsed to dots — rows reclaim width */
export const ALPHABET_INDEX_GUTTER_COLLAPSED = 10;
/** @deprecated use ALPHABET_INDEX_GUTTER_EXPANDED */
export const ALPHABET_INDEX_GUTTER = ALPHABET_INDEX_GUTTER_EXPANDED;

type Props = {
  activeLetters: Set<string>;
  onSelectLetter: (letter: string) => void;
  /** Fires when strip expands/collapses so the list can reclaim width. */
  onExpandedChange?: (expanded: boolean) => void;
  /**
   * Override bottom inset (px from screen/parent bottom).
   * Default: clears the floating tab bar. Pass a small value on stack screens.
   */
  bottomInset?: number;
};

function letterAtY(y: number, height: number, letters: string[]): string {
  'worklet';
  if (height <= 0 || letters.length === 0) return letters[0] ?? 'A';
  const clamped = Math.min(Math.max(y, 0), height - 1);
  const idx = Math.min(letters.length - 1, Math.floor((clamped / height) * letters.length));
  return letters[idx]!;
}

export function AlphabetIndex({
  activeLetters,
  onSelectLetter,
  onExpandedChange,
  bottomInset,
}: Props) {
  const { colors, isDark } = useAppTheme();
  const tabClearance = useFloatingTabBarClearance(8);
  const bottomClearance = bottomInset ?? tabClearance;
  const [previewLetter, setPreviewLetter] = useState<string | null>(null);
  const previewY = useSharedValue(0);
  const previewOpacity = useSharedValue(0);
  const stripH = useSharedValue(1);
  /** 1 = letters expanded, 0 = dots collapsed */
  const expanded = useSharedValue(1);
  const lastLetterRef = useRef('');
  const collapseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchingRef = useRef(false);
  const onExpandedChangeRef = useRef(onExpandedChange);
  onExpandedChangeRef.current = onExpandedChange;

  const letters = useMemo(() => {
    const hasHash = activeLetters.has('#');
    return hasHash ? ['#', ...LETTERS] : LETTERS;
  }, [activeLetters]);

  const notifyExpanded = useCallback((isExpanded: boolean) => {
    onExpandedChangeRef.current?.(isExpanded);
  }, []);

  const clearCollapseTimer = useCallback(() => {
    if (collapseTimer.current) {
      clearTimeout(collapseTimer.current);
      collapseTimer.current = null;
    }
  }, []);

  const scheduleCollapse = useCallback(() => {
    clearCollapseTimer();
    collapseTimer.current = setTimeout(() => {
      if (touchingRef.current) return;
      expanded.value = withTiming(0, { duration: ANIM_MS });
      notifyExpanded(false);
    }, COLLAPSE_MS);
  }, [clearCollapseTimer, expanded, notifyExpanded]);

  const expandNow = useCallback(() => {
    clearCollapseTimer();
    expanded.value = withTiming(1, { duration: ANIM_MS });
    notifyExpanded(true);
  }, [clearCollapseTimer, expanded, notifyExpanded]);

  useEffect(() => {
    notifyExpanded(true);
    scheduleCollapse();
    return () => clearCollapseTimer();
  }, [clearCollapseTimer, notifyExpanded, scheduleCollapse]);

  const emit = useCallback(
    (letter: string, y: number) => {
      if (letter !== lastLetterRef.current) {
        lastLetterRef.current = letter;
        void Haptics.selectionAsync();
      }
      setPreviewLetter(letter);
      previewY.value = y;
      onSelectLetter(letter);
    },
    [onSelectLetter, previewY]
  );

  const onTouchStart = useCallback(
    (letter: string, y: number) => {
      touchingRef.current = true;
      expandNow();
      previewOpacity.value = withTiming(1, { duration: 80 });
      emit(letter, y);
    },
    [emit, expandNow, previewOpacity]
  );

  const onTouchMove = useCallback(
    (letter: string, y: number) => {
      emit(letter, y);
    },
    [emit]
  );

  const onTouchEnd = useCallback(() => {
    touchingRef.current = false;
    previewOpacity.value = withTiming(0, { duration: 120 });
    setPreviewLetter(null);
    lastLetterRef.current = '';
    scheduleCollapse();
  }, [previewOpacity, scheduleCollapse]);

  const onStripLayout = useCallback(
    (e: LayoutChangeEvent) => {
      stripH.value = Math.max(1, e.nativeEvent.layout.height);
    },
    [stripH]
  );

  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      const letter = letterAtY(e.y, stripH.value, letters);
      runOnJS(onTouchStart)(letter, e.y);
    })
    .onUpdate((e) => {
      const letter = letterAtY(e.y, stripH.value, letters);
      runOnJS(onTouchMove)(letter, e.y);
    })
    .onFinalize(() => {
      runOnJS(onTouchEnd)();
    });

  const bubbleStyle = useAnimatedStyle(() => {
    const size = 56;
    const half = size / 2;
    // Keep bubble fully inside the strip bounds (don't slide under the tab bar at Z)
    const maxTop = Math.max(0, stripH.value - size);
    const top = Math.min(Math.max(previewY.value - half, 0), maxTop);
    return {
      opacity: previewOpacity.value,
      transform: [{ translateY: top }],
    };
  });

  const stripShellStyle = useAnimatedStyle(() => ({
    width: interpolate(expanded.value, [0, 1], [8, 20], Extrapolation.CLAMP),
    paddingVertical: interpolate(expanded.value, [0, 1], [4, 4], Extrapolation.CLAMP),
    borderRadius: interpolate(expanded.value, [0, 1], [4, 10], Extrapolation.CLAMP),
  }));

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          top: 8,
          bottom: bottomClearance,
          // Keep full expanded hit width even when dots look thin
          width: ALPHABET_INDEX_GUTTER_EXPANDED,
          zIndex: 40,
          elevation: 40,
        },
      ]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bubble,
          {
            backgroundColor: colors.primary,
            shadowColor: '#000',
          },
          bubbleStyle,
        ]}
      >
        <Text style={styles.bubbleText}>{previewLetter ?? ''}</Text>
      </Animated.View>

      {/* Full-width invisible hit target; visible strip shrinks inside it */}
      <GestureDetector gesture={pan}>
        <Animated.View onLayout={onStripLayout} style={styles.hitArea}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.strip,
              {
                backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
              },
              stripShellStyle,
            ]}
          >
            {letters.map((letter) => (
              <IndexGlyph
                key={letter}
                letter={letter}
                active={activeLetters.has(letter)}
                expanded={expanded}
                activeColor={colors.primary}
                mutedColor={colors.muted}
              />
            ))}
          </Animated.View>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

function IndexGlyph({
  letter,
  active,
  expanded,
  activeColor,
  mutedColor,
}: {
  letter: string;
  active: boolean;
  expanded: { value: number };
  activeColor: string;
  mutedColor: string;
}) {
  const letterStyle = useAnimatedStyle(() => ({
    opacity: interpolate(expanded.value, [0.35, 1], [0, active ? 1 : 0.4], Extrapolation.CLAMP),
    transform: [
      {
        scale: interpolate(expanded.value, [0, 1], [0.4, 1], Extrapolation.CLAMP),
      },
    ],
  }));

  const dotStyle = useAnimatedStyle(() => ({
    opacity: interpolate(expanded.value, [0, 0.55], [active ? 0.95 : 0.35, 0], Extrapolation.CLAMP),
    transform: [
      {
        scale: interpolate(expanded.value, [0, 1], [1, 0.2], Extrapolation.CLAMP),
      },
    ],
  }));

  return (
    <View style={styles.glyphSlot}>
      <Animated.Text
        allowFontScaling={false}
        style={[
          styles.letter,
          { color: active ? activeColor : mutedColor },
          letterStyle,
        ]}
      >
        {letter}
      </Animated.Text>
      <Animated.View
        style={[
          styles.dot,
          { backgroundColor: active ? activeColor : mutedColor },
          dotStyle,
        ]}
      />
    </View>
  );
}

export function nameIndexLetter(fullName: string): string {
  const c = fullName.trim().charAt(0).toUpperCase();
  if (c >= 'A' && c <= 'Z') return c;
  return '#';
}

export function buildLetterIndex(names: string[]): {
  firstIndexByLetter: Map<string, number>;
  activeLetters: Set<string>;
} {
  const firstIndexByLetter = new Map<string, number>();
  const activeLetters = new Set<string>();
  names.forEach((name, index) => {
    const letter = nameIndexLetter(name);
    activeLetters.add(letter);
    if (!firstIndexByLetter.has(letter)) {
      firstIndexByLetter.set(letter, index);
    }
  });
  return { firstIndexByLetter, activeLetters };
}

export function resolveLetterIndex(
  letter: string,
  firstIndexByLetter: Map<string, number>,
  letterOrder: string[]
): number {
  const exact = firstIndexByLetter.get(letter);
  if (exact != null) return exact;

  const start = letterOrder.indexOf(letter);
  if (start < 0) {
    const first = firstIndexByLetter.values().next();
    return first.done ? 0 : first.value;
  }

  for (let i = start + 1; i < letterOrder.length; i++) {
    const idx = firstIndexByLetter.get(letterOrder[i]!);
    if (idx != null) return idx;
  }
  for (let i = start - 1; i >= 0; i--) {
    const idx = firstIndexByLetter.get(letterOrder[i]!);
    if (idx != null) return idx;
  }
  return 0;
}

export function alphabetOrder(includeHash: boolean): string[] {
  return includeHash ? ['#', ...LETTERS] : LETTERS;
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    right: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  hitArea: {
    flex: 1,
    width: '100%',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  strip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    overflow: 'hidden',
  },
  glyphSlot: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    maxHeight: 14,
  },
  letter: {
    position: 'absolute',
    fontSize: 10,
    fontFamily: 'Poppins_600SemiBold',
    lineHeight: 11,
    textAlign: 'center',
  },
  dot: {
    position: 'absolute',
    width: 2,
    height: 2,
    borderRadius: 1,
  },
  bubble: {
    position: 'absolute',
    top: 0,
    right: ALPHABET_INDEX_GUTTER_EXPANDED + 2,
    width: 56,
    height: 56,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  bubbleText: {
    fontFamily: 'Poppins_700Bold',
    fontSize: 28,
    color: '#FFFFFF',
    lineHeight: 34,
  },
});
