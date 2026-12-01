import { Text, View } from 'react-native';

import { useAppTheme } from '@/lib/theme-context';

type Point = { label: string; amount: number };

type Props = {
  data: Point[];
};

export function RevenueChart({ data }: Props) {
  const { colors } = useAppTheme();
  const max = Math.max(...data.map((d) => d.amount), 0);
  const hasRevenue = max > 0;

  return (
    <View className="mt-3">
      <View className="h-32 flex-row items-end justify-between gap-1">
        {data.map((point) => {
          // When all zero, keep tiny placeholders so axis stays readable.
          // When any month has revenue, height is strictly proportional (0 amount = 0 height).
          const height = hasRevenue
            ? Math.round((point.amount / max) * 112)
            : 3;
          return (
            <View key={point.label} className="flex-1 items-center justify-end">
              <View
                className="w-full max-w-[14px] rounded-t-md"
                style={{
                  height: Math.max(height, hasRevenue && point.amount > 0 ? 4 : height),
                  backgroundColor: colors.primary,
                }}
              />
            </View>
          );
        })}
      </View>
      <View className="mt-2 flex-row justify-between">
        {data.map((point) => (
          <Text
            key={point.label}
            className="flex-1 text-center text-[9px]"
            style={{ fontFamily: 'Poppins_400Regular', color: colors.muted }}
          >
            {point.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
