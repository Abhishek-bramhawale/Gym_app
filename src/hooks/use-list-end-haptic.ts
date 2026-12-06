import * as Haptics from 'expo-haptics';
import { useCallback, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

const END_THRESHOLD = 8;
const RESET_DISTANCE = 80;

/**
 * Fires a soft selection tick once when the list reaches the bottom,
 * then arms again only after scrolling clearly away.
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
        void Haptics.selectionAsync();
      }
      return;
    }

    if (distanceFromEnd > RESET_DISTANCE) {
      atEndRef.current = false;
    }
  }, []);

  return onScroll;
}
