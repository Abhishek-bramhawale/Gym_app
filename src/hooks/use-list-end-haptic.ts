import * as Haptics from 'expo-haptics';
import { useCallback, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

const END_THRESHOLD = 12;
const RESET_DISTANCE = 48;

/**
 * Fires a light haptic once when the list scroll reaches the bottom,
 * then arms again after the user scrolls back up.
 */
export function useListEndHaptic() {
  const atEndRef = useRef(false);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
    const scrollable = contentSize.height - layoutMeasurement.height;
    if (scrollable <= END_THRESHOLD) {
      atEndRef.current = false;
      return;
    }

    const distanceFromEnd = scrollable - contentOffset.y;
    if (distanceFromEnd <= END_THRESHOLD) {
      if (!atEndRef.current) {
        atEndRef.current = true;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      return;
    }

    if (distanceFromEnd > RESET_DISTANCE) {
      atEndRef.current = false;
    }
  }, []);

  return onScroll;
}
