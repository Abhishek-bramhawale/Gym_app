import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Dimensions,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/lib/theme-context';

const SCREEN_H = Dimensions.get('window').height;
const DISMISS_Y = 120;
const MAX_DIM = 0.55;
const OPEN_MS = 280;
const CLOSE_MS = 220;

type Props = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Pinned below scroll content — stays visible above the keyboard. */
  footer?: React.ReactNode;
  /** Ignored — kept for API compatibility with callers. */
  snapPoints?: (string | number)[];
  scrollable?: boolean;
  sheetStyle?: ViewStyle;
};

/**
 * Custom bottom sheet (no RN Modal scrim / no gorhom present() timing).
 * - Sheet slides up on first open
 * - Backdrop dims with RN Animated (works on Android Expo Go)
 * - Tap above sheet or drag handle down to close
 * - Lifts above the keyboard so focused inputs stay visible
 */
export function DraggableBottomSheet({
  visible,
  onClose,
  children,
  footer,
  scrollable = true,
  sheetStyle,
}: Props) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();

  const [mounted, setMounted] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const translateY = useRef(new Animated.Value(SCREEN_H)).current;
  const dim = useRef(new Animated.Value(0)).current;
  const keyboardLift = useRef(new Animated.Value(0)).current;
  const dragOffset = useRef(0);
  const closingRef = useRef(false);

  function finishUnmount() {
    setMounted(false);
    closingRef.current = false;
    translateY.setValue(SCREEN_H);
    dim.setValue(0);
    keyboardLift.setValue(0);
    setKeyboardHeight(0);
  }

  function animateOpen() {
    closingRef.current = false;
    translateY.setValue(SCREEN_H);
    dim.setValue(0);
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration: OPEN_MS,
        useNativeDriver: true,
      }),
      Animated.timing(dim, {
        toValue: MAX_DIM,
        duration: OPEN_MS,
        useNativeDriver: true,
      }),
    ]).start();
  }

  function animateClose(notifyParent: boolean) {
    if (closingRef.current) return;
    closingRef.current = true;
    Keyboard.dismiss();
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: SCREEN_H,
        duration: CLOSE_MS,
        useNativeDriver: true,
      }),
      Animated.timing(dim, {
        toValue: 0,
        duration: CLOSE_MS,
        useNativeDriver: true,
      }),
      Animated.timing(keyboardLift, {
        toValue: 0,
        duration: CLOSE_MS,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (!finished) return;
      finishUnmount();
      if (notifyParent) onClose();
    });
  }

  useEffect(() => {
    if (visible) {
      setMounted(true);
    } else if (mounted) {
      animateClose(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  useEffect(() => {
    if (mounted && visible) {
      const id = requestAnimationFrame(() => animateOpen());
      return () => cancelAnimationFrame(id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted, visible]);

  useEffect(() => {
    if (!mounted) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      animateClose(true);
      return true;
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mounted]);

  // Lift sheet above keyboard (Modals don't get window resize reliably)
  useEffect(() => {
    if (!mounted) return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = e.endCoordinates.height;
      setKeyboardHeight(h);
      // Lift by full keyboard height so sticky footer (Save) clears the keys.
      Animated.timing(keyboardLift, {
        toValue: -Math.max(0, h),
        duration: Platform.OS === 'ios' ? e.duration || 250 : 180,
        useNativeDriver: true,
      }).start();
    });
    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      setKeyboardHeight(0);
      Animated.timing(keyboardLift, {
        toValue: 0,
        duration: Platform.OS === 'ios' ? (e as { duration?: number }).duration || 200 : 160,
        useNativeDriver: true,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [mounted, insets.bottom, keyboardLift]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 4,
      onPanResponderGrant: () => {
        translateY.stopAnimation((v) => {
          dragOffset.current = v;
        });
      },
      onPanResponderMove: (_, g) => {
        // Down only
        const next = Math.max(0, dragOffset.current + g.dy);
        translateY.setValue(next);
        const progress = Math.min(1, next / 280);
        dim.setValue(MAX_DIM * (1 - progress));
      },
      onPanResponderRelease: (_, g) => {
        const current = Math.max(0, dragOffset.current + g.dy);
        if (current > DISMISS_Y || g.vy > 1.2) {
          animateClose(true);
        } else {
          Animated.parallel([
            Animated.spring(translateY, {
              toValue: 0,
              useNativeDriver: true,
              bounciness: 0,
              speed: 20,
            }),
            Animated.timing(dim, {
              toValue: MAX_DIM,
              duration: 160,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
    })
  ).current;

  if (!mounted) return null;

  const body = scrollable ? (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
      bounces={false}
      style={[{ width: '100%' }, footer ? { flexGrow: 0, flexShrink: 1 } : null]}
      contentContainerStyle={{ width: '100%', paddingBottom: footer ? 4 : 8 }}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={{ width: '100%' }}>{children}</View>
  );

  // When keyboard is open the sheet is already lifted — use tight bottom padding
  // so the sticky footer isn't clipped under the keyboard edge.
  const bottomPad = keyboardHeight > 0 ? 12 : Math.max(insets.bottom, 20);

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => animateClose(true)}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, { opacity: dim }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => animateClose(true)} />
        </Animated.View>

        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              paddingBottom: bottomPad,
              maxHeight:
                keyboardHeight > 0
                  ? Math.max(280, SCREEN_H - keyboardHeight - 24)
                  : SCREEN_H * 0.85,
              transform: [{ translateY: Animated.add(translateY, keyboardLift) }],
            },
            sheetStyle,
          ]}
        >
          <View {...panResponder.panHandlers} style={styles.handleHit}>
            <View style={[styles.handle, { backgroundColor: colors.border }]} />
          </View>
          {body}
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#000000',
  },
  sheet: {
    width: '100%',
    alignSelf: 'stretch',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 4,
    maxHeight: SCREEN_H * 0.85,
  },
  handleHit: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  handle: {
    width: 48,
    height: 5,
    borderRadius: 999,
  },
  footer: {
    paddingTop: 8,
  },
});
