import { useMemo, useState } from 'react';
import { LayoutChangeEvent, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import type { MonthlyRevenuePoint } from '@/lib/queries/gym-data';
import { useAppTheme } from '@/lib/theme-context';

type Props = {
  data: MonthlyRevenuePoint[];
  selectedKey?: string;
  onSelectMonth?: (point: MonthlyRevenuePoint) => void;
};

export function RevenueChart({ data, selectedKey, onSelectMonth }: Props) {
  const { colors } = useAppTheme();
  const max = Math.max(...data.map((d) => d.amount), 0);
  const hasRevenue = max > 0;

  const currentMonthIndex = useMemo(() => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const idx = data.findIndex((d) => d.key === key);
    return idx >= 0 ? idx : Math.max(0, data.length - 1);
  }, [data]);

  const selectedIndex = useMemo(() => {
    if (selectedKey) {
      const idx = data.findIndex((d) => d.key === selectedKey);
      if (idx >= 0) return idx;
    }
    return currentMonthIndex;
  }, [currentMonthIndex, data, selectedKey]);

  const [chartWidth, setChartWidth] = useState(0);

  function selectFromX(x: number) {
    if (chartWidth <= 0 || data.length === 0) return;
    const slot = chartWidth / data.length;
    const next = Math.min(data.length - 1, Math.max(0, Math.floor(x / slot)));
    const point = data[next];
    if (point) onSelectMonth?.(point);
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
      <GestureDetector gesture={gesture}>
        <View onLayout={onLayout} collapsable={false}>
          <View className="h-28 flex-row items-end justify-between gap-1">
            {data.map((point, index) => {
              const height = hasRevenue ? Math.round((point.amount / max) * 100) : 3;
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
