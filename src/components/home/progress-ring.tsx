import { Text, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Stop } from 'react-native-svg';

import { useAppTheme } from '@/lib/theme-context';

type Props = {
  percent: number;
  active: number;
  total: number;
  size?: number;
};

export function ProgressRing({ percent, active, total, size = 128 }: Props) {
  const { colors, isDark } = useAppTheme();
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;
  const discFill = isDark ? colors.card : '#FFFFFF';
  const track = isDark ? '#2A2A2A' : '#F3F4F6';

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: discFill,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor="#22D3EE" />
            <Stop offset="100%" stopColor="#22C55E" />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={radius - stroke / 2} fill={discFill} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={track}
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
      <View className="absolute items-center px-1">
        <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 11, color: colors.muted }}>
          {clamped}%
        </Text>
        <Text
          style={{
            fontFamily: 'Poppins_700Bold',
            fontSize: 26,
            color: colors.text,
            lineHeight: 30,
          }}
        >
          {active}
        </Text>
        <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 9, color: colors.text }}>
          Active Members
        </Text>
        <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 9, color: colors.muted }}>
          {active} / {total}
        </Text>
      </View>
    </View>
  );
}
