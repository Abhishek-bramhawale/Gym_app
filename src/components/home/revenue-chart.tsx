import { Text, View } from 'react-native';

type Point = { label: string; amount: number };

type Props = {
  data: Point[];
};

export function RevenueChart({ data }: Props) {
  const max = Math.max(...data.map((d) => d.amount), 1);

  return (
    <View className="mt-4">
      <View className="h-36 flex-row items-end justify-between gap-1">
        {data.map((point) => {
          const height = Math.max(6, Math.round((point.amount / max) * 120));
          return (
            <View key={point.label} className="flex-1 items-center justify-end">
              <View
                className="w-full max-w-[18px] rounded-t-md bg-primary"
                style={{ height }}
              />
            </View>
          );
        })}
      </View>
      <View className="mt-2 flex-row justify-between">
        {data.map((point) => (
          <Text
            key={point.label}
            className="flex-1 text-center text-[9px] text-app-muted dark:text-dark-muted"
            style={{ fontFamily: 'Poppins_400Regular' }}
          >
            {point.label}
          </Text>
        ))}
      </View>
    </View>
  );
}
