import { useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { formatINR } from '@/lib/format';
import { useAppTheme } from '@/lib/theme-context';

type Point = { key: string; label: string; amount: number };

type Props = {
  data: Point[];
};

function monthTitle(point: Point): string {
  const [year, month] = point.key.split('-');
  if (!year || !month) return point.label;
  return `${point.label} ${year}`;
}

export function RevenueChart({ data }: Props) {
  const { colors } = useAppTheme();
  const max = Math.max(...data.map((d) => d.amount), 0);
  const hasRevenue = max > 0;

  const currentMonthIndex = useMemo(() => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const idx = data.findIndex((d) => d.key === key);
    return idx >= 0 ? idx : Math.max(0, data.length - 1);
  }, [data]);

  const [selectedIndex, setSelectedIndex] = useState(currentMonthIndex);
  const [chartWidth, setChartWidth] = useState(0);

  useEffect(() => {
    setSelectedIndex(currentMonthIndex);
  }, [currentMonthIndex]);

  const selected = data[selectedIndex] ?? data[currentMonthIndex] ?? data[0];

  function selectFromX(x: number) {
    if (chartWidth <= 0 || data.length === 0) return;
    const slot = chartWidth / data.length;
    const next = Math.min(data.length - 1, Math.max(0, Math.floor(x / slot)));
    setSelectedIndex((prev) => (prev === next ? prev : next));
  }

  const pan = Gesture.Pan()
    .activeOffsetX([-4, 4])
    .failOffsetY([-12, 12])
    .onBegin((e) => {
      runOnJS(selectFromX)(e.x);
    })
    .onUpdate((e) => {
      runOnJS(selectFromX)(e.x);
    });

  const tap = Gesture.Tap().onEnd((e) => {
    runOnJS(selectFromX)(e.x);
  });

  const gesture = Gesture.Simultaneous(pan, tap);

  function onLayout(e: LayoutChangeEvent) {
    setChartWidth(e.nativeEvent.layout.width);
  }

  return (
    <View className="mt-3">
      <View className="mb-2 flex-row items-end justify-between">
        <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 12, color: colors.muted }}>
          {selected ? monthTitle(selected) : '—'}
        </Text>
        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 14, color: colors.text }}>
          {selected ? formatINR(selected.amount) : formatINR(0)}
        </Text>
      </View>

      <GestureDetector gesture={gesture}>
        <View onLayout={onLayout} collapsable={false}>
          <View className="h-32 flex-row items-end justify-between gap-1">
            {data.map((point, index) => {
              const height = hasRevenue
                ? Math.round((point.amount / max) * 112)
                : 3;
              const selectedBar = index === selectedIndex;
              return (
                <View key={point.key || point.label} className="flex-1 items-center justify-end">
                  <View
                    className="w-full max-w-[14px] rounded-t-md"
                    style={{
                      height: Math.max(height, hasRevenue && point.amount > 0 ? 4 : height),
                      backgroundColor: colors.primary,
                      opacity: selectedBar ? 1 : 0.35,
                    }}
                  />
                </View>
              );
            })}
          </View>
          <View className="mt-2 flex-row justify-between">
            {data.map((point, index) => (
              <Text
                key={point.key || point.label}
                className="flex-1 text-center text-[9px]"
                style={{
                  fontFamily:
                    index === selectedIndex ? 'Poppins_600SemiBold' : 'Poppins_400Regular',
                  color: index === selectedIndex ? colors.text : colors.muted,
                }}
              >
                {point.label}
              </Text>
            ))}
          </View>
        </View>
      </GestureDetector>
    </View>
  );
}
