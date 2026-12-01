import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  Image as RNImage,
  LayoutChangeEvent,
  PanResponder,
  Text,
  View,
} from 'react-native';

import { cloudinaryLarge } from '@/lib/cloudinary';
import { shortMonthYear } from '@/lib/format';
import { useAppTheme } from '@/lib/theme-context';

type Props = {
  beforePublicId: string;
  afterPublicId: string;
  beforeTakenAt: string;
  afterTakenAt: string;
};

function probeAspect(uri: string): Promise<number> {
  return new Promise((resolve) => {
    RNImage.getSize(
      uri,
      (w, h) => resolve(w > 0 ? h / w : 4 / 3),
      () => resolve(4 / 3)
    );
  });
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value));
}

export function BeforeAfterSlider({
  beforePublicId,
  afterPublicId,
  beforeTakenAt,
  afterTakenAt,
}: Props) {
  const { colors } = useAppTheme();
  const [width, setWidth] = useState(0);
  const [split, setSplit] = useState(0.5);
  const [aspect, setAspect] = useState(4 / 3);

  const widthRef = useRef(1);
  const splitRef = useRef(0.5);
  const startSplitRef = useRef(0.5);

  useEffect(() => {
    splitRef.current = split;
  }, [split]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      probeAspect(cloudinaryLarge(beforePublicId)),
      probeAspect(cloudinaryLarge(afterPublicId)),
    ]).then(([beforeAspect, afterAspect]) => {
      if (!alive) return;
      setAspect(Math.max(beforeAspect, afterAspect, 0.75));
    });
    return () => {
      alive = false;
    };
  }, [beforePublicId, afterPublicId]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        // Don't steal touches on press — let vertical scrolls reach the parent ScrollView
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: (_, gesture) => {
          const { dx, dy } = gesture;
          return Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.35;
        },
        onMoveShouldSetPanResponderCapture: (_, gesture) => {
          const { dx, dy } = gesture;
          return Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.35;
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          startSplitRef.current = splitRef.current;
        },
        onPanResponderMove: (_, gesture) => {
          const w = Math.max(widthRef.current, 1);
          const next = clamp01(startSplitRef.current + gesture.dx / w);
          splitRef.current = next;
          setSplit(next);
        },
        onPanResponderRelease: () => {
          startSplitRef.current = splitRef.current;
        },
      }),
    []
  );

  function onLayout(e: LayoutChangeEvent) {
    const w = e.nativeEvent.layout.width;
    widthRef.current = w;
    setWidth(w);
  }

  const maxHeight = Dimensions.get('window').height * 0.72;
  const naturalHeight = width > 0 ? Math.max(width * aspect, 200) : 280;
  const height = Math.min(naturalHeight, maxHeight);
  const contentFit = naturalHeight > maxHeight ? 'contain' : 'cover';
  const clipWidth = width * split;
  const handleLeft = width > 0 ? Math.min(width - 36, Math.max(0, clipWidth - 18)) : 0;

  return (
    <View style={{ overflow: 'hidden', borderRadius: 16, backgroundColor: '#1A1A1A' }}>
      <View
        style={{ height, width: '100%' }}
        onLayout={onLayout}
        {...panResponder.panHandlers}
      >
        <Image
          source={{ uri: cloudinaryLarge(afterPublicId) }}
          style={{ width: '100%', height: '100%' }}
          contentFit={contentFit}
        />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: Math.max(clipWidth, 0),
            overflow: 'hidden',
          }}
        >
          <Image
            source={{ uri: cloudinaryLarge(beforePublicId) }}
            style={{ width: Math.max(width, 1), height }}
            contentFit={contentFit}
          />
        </View>

        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: Math.max(0, Math.min(width - 2, clipWidth - 1)),
            top: 0,
            bottom: 0,
            width: 2,
            backgroundColor: '#9CA3AF',
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: handleLeft,
            top: height / 2 - 18,
            height: 36,
            width: 36,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 18,
            backgroundColor: colors.primary,
          }}
        >
          <Ionicons name="swap-horizontal" size={16} color="#FFF" />
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          paddingHorizontal: 12,
          paddingVertical: 8,
        }}
      >
        <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: '#9CA3AF' }}>
          Before · {shortMonthYear(beforeTakenAt)}
        </Text>
        <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: '#9CA3AF' }}>
          After · {shortMonthYear(afterTakenAt)}
        </Text>
      </View>
    </View>
  );
}
