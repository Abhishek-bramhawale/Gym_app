import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Stop } from 'react-native-svg';

import { useAppTheme } from '@/lib/theme-context';

type Props = {
  percent: number;
  active: number;
  total: number;
  size?: number;
};

export function ProgressRing({ percent, active, total, size = 160 }: Props) {
  const { isDark } = useAppTheme();
  const stroke = 14;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <View style={{ width: size, height: size }} className="items-center justify-center">
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#22D3EE" />
            <Stop offset="100%" stopColor="#22C55E" />
          </LinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={isDark ? '#2A2A2A' : '#E5E7EB'}
          strokeWidth={stroke}
          fill="none"
        />
        <G transform={`rotate(-90 ${size / 2} ${size / 2})`}>
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="url(#ringGrad)"
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </G>
      </Svg>
      <View className="absolute items-center">
        <Text
          className="text-xs text-app-muted dark:text-dark-muted"
          style={{ fontFamily: 'Poppins_500Medium' }}
        >
          {clamped}%
        </Text>
        <Text
          className="text-3xl text-app-text dark:text-white"
          style={{ fontFamily: 'Poppins_700Bold' }}
        >
          {active}
        </Text>
        <Text
          className="text-xs text-app-text dark:text-white"
          style={{ fontFamily: 'Poppins_500Medium' }}
        >
          Active Members
        </Text>
        <Text
          className="text-[11px] text-app-muted dark:text-dark-muted"
          style={{ fontFamily: 'Poppins_400Regular' }}
        >
          {active} / {total}
        </Text>
      </View>
    </View>
  );
}
