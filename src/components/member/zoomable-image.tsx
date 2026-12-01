import { Image } from 'expo-image';
import { useEffect } from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const MIN_SCALE = 1;
const MAX_SCALE = 4;

export type GalleryImage = {
  id: string;
  uri: string;
};

type Props = {
  items: GalleryImage[];
  index: number;
  onIndexChange: (index: number) => void;
  width: number;
  height: number;
  style?: StyleProp<ViewStyle>;
};

export function ZoomableImage({
  items,
  index,
  onIndexChange,
  width,
  height,
  style,
}: Props) {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const zoomX = useSharedValue(0);
  const zoomY = useSharedValue(0);
  const savedZoomX = useSharedValue(0);
  const savedZoomY = useSharedValue(0);

  const pageW = useSharedValue(width);
  const indexSV = useSharedValue(index);
  const dragX = useSharedValue(0);
  const countSV = useSharedValue(items.length);
  const animating = useSharedValue(false);

  useEffect(() => {
    pageW.value = width;
  }, [width, pageW]);

  useEffect(() => {
    countSV.value = items.length;
  }, [items.length, countSV]);

  // External index changes (open viewer / delete) — snap, don't animate
  useEffect(() => {
    indexSV.value = index;
    dragX.value = 0;
    animating.value = false;
    scale.value = 1;
    savedScale.value = 1;
    zoomX.value = 0;
    zoomY.value = 0;
    savedZoomX.value = 0;
    savedZoomY.value = 0;
  }, [
    index,
    indexSV,
    dragX,
    animating,
    scale,
    savedScale,
    zoomX,
    zoomY,
    savedZoomX,
    savedZoomY,
  ]);

  function resetZoom() {
    'worklet';
    scale.value = withTiming(1);
    savedScale.value = 1;
    zoomX.value = withTiming(0);
    zoomY.value = withTiming(0);
    savedZoomX.value = 0;
    savedZoomY.value = 0;
  }

  function commitIndex(next: number) {
    onIndexChange(next);
  }

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      if (animating.value) return;
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, savedScale.value * e.scale));
      scale.value = next;
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1.05) {
        resetZoom();
      }
    });

  const pan = Gesture.Pan()
    .maxPointers(1)
    .onUpdate((e) => {
      if (animating.value) return;

      if (scale.value > 1.05) {
        zoomX.value = savedZoomX.value + e.translationX;
        zoomY.value = savedZoomY.value + e.translationY;
        return;
      }

      let x = e.translationX;
      if (indexSV.value <= 0 && x > 0) x *= 0.28;
      if (indexSV.value >= countSV.value - 1 && x < 0) x *= 0.28;
      dragX.value = x;
    })
    .onEnd((e) => {
      if (animating.value) return;

      if (scale.value > 1.05) {
        savedZoomX.value = zoomX.value;
        savedZoomY.value = zoomY.value;
        return;
      }

      const w = Math.max(pageW.value, 1);
      const threshold = w * 0.22;
      const canNext = indexSV.value < countSV.value - 1;
      const canPrev = indexSV.value > 0;
      const goNext = canNext && (dragX.value < -threshold || e.velocityX < -650);
      const goPrev = canPrev && (dragX.value > threshold || e.velocityX > 650);

      if (goNext) {
        const next = indexSV.value + 1;
        animating.value = true;
        dragX.value = withTiming(-w, { duration: 230 }, (finished) => {
          if (!finished) {
            animating.value = false;
            return;
          }
          // Bump index + clear drag in the same frame → no visual jump / flash
          indexSV.value = next;
          dragX.value = 0;
          animating.value = false;
          resetZoom();
          runOnJS(commitIndex)(next);
        });
        return;
      }

      if (goPrev) {
        const next = indexSV.value - 1;
        animating.value = true;
        dragX.value = withTiming(w, { duration: 230 }, (finished) => {
          if (!finished) {
            animating.value = false;
            return;
          }
          indexSV.value = next;
          dragX.value = 0;
          animating.value = false;
          resetZoom();
          runOnJS(commitIndex)(next);
        });
        return;
      }

      dragX.value = withSpring(0, { damping: 22, stiffness: 220 });
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (animating.value) return;
      if (scale.value > 1.1) {
        resetZoom();
      } else {
        scale.value = withTiming(2.2);
        savedScale.value = 2.2;
      }
    });

  const composed = Gesture.Simultaneous(pinch, pan, doubleTap);

  const trackStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -indexSV.value * pageW.value + dragX.value }],
  }));

  const currentZoomStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: zoomX.value },
      { translateY: zoomY.value },
      { scale: scale.value },
    ],
  }));

  // Render a small window around the current index for memory / speed
  const windowStart = Math.max(0, index - 1);
  const windowEnd = Math.min(items.length - 1, index + 1);

  return (
    <GestureDetector gesture={composed}>
      <Animated.View style={[{ width, height, overflow: 'hidden' }, style]}>
        <Animated.View style={[{ height, width: items.length * width }, trackStyle]}>
          {items.map((item, i) => {
            if (i < windowStart - 1 || i > windowEnd + 1) {
              return <View key={item.id} style={{ position: 'absolute', left: i * width, width, height }} />;
            }

            const isCurrent = i === index;

            return (
              <View
                key={item.id}
                style={{
                  position: 'absolute',
                  left: i * width,
                  width,
                  height,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isCurrent ? (
                  <Animated.View
                    style={[{ width, height, alignItems: 'center', justifyContent: 'center' }, currentZoomStyle]}
                  >
                    <Image
                      source={{ uri: item.uri }}
                      style={{ width: '100%', height: '100%' }}
                      contentFit="contain"
                    />
                  </Animated.View>
                ) : (
                  <Image
                    source={{ uri: item.uri }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="contain"
                  />
                )}
              </View>
            );
          })}
        </Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}
