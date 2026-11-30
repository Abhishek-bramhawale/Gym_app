import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, PanResponder, Text, View } from 'react-native';

import { cloudinaryLarge } from '@/lib/cloudinary';
import { shortMonthYear } from '@/lib/format';

type Props = {
  beforePublicId: string;
  afterPublicId: string;
  beforeTakenAt: string;
  afterTakenAt: string;
};

export function BeforeAfterSlider({
  beforePublicId,
  afterPublicId,
  beforeTakenAt,
  afterTakenAt,
}: Props) {
  const [width, setWidth] = useState(0);
  const [split, setSplit] = useState(0.5);
  const widthRef = useRef(0);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (e) => {
          const w = widthRef.current;
          if (w <= 0) return;
          setSplit(Math.min(0.9, Math.max(0.1, e.nativeEvent.locationX / w)));
        },
        onPanResponderMove: (e) => {
          const w = widthRef.current;
          if (w <= 0) return;
          setSplit(Math.min(0.9, Math.max(0.1, e.nativeEvent.locationX / w)));
        },
      }),
    []
  );

  function onLayout(e: LayoutChangeEvent) {
    const w = e.nativeEvent.layout.width;
    widthRef.current = w;
    setWidth(w);
  }

  const clipWidth = width * split;

  return (
    <View className="overflow-hidden rounded-2xl bg-dark-elevated" onLayout={onLayout} {...pan.panHandlers}>
      <View style={{ height: 220 }}>
        <Image
          source={{ uri: cloudinaryLarge(afterPublicId) }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
        />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            bottom: 0,
            width: clipWidth,
            overflow: 'hidden',
          }}
        >
          <Image
            source={{ uri: cloudinaryLarge(beforePublicId) }}
            style={{ width: Math.max(width, 1), height: 220 }}
            contentFit="cover"
          />
        </View>

        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: clipWidth - 1,
            top: 0,
            bottom: 0,
            width: 2,
            backgroundColor: '#9CA3AF',
          }}
        />
        <View
          pointerEvents="none"
          className="absolute h-9 w-9 items-center justify-center rounded-full bg-primary"
          style={{ left: clipWidth - 18, top: 91 }}
        >
          <Ionicons name="swap-horizontal" size={16} color="#FFF" />
        </View>
      </View>

      <View className="flex-row justify-between px-3 py-2">
        <Text className="text-xs text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
          Before · {shortMonthYear(beforeTakenAt)}
        </Text>
        <Text className="text-xs text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
          After · {shortMonthYear(afterTakenAt)}
        </Text>
      </View>
    </View>
  );
}
