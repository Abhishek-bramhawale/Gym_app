import { Ionicons } from '@expo/vector-icons';
import { Text, View, Pressable } from 'react-native';

import { useAppTheme } from '@/lib/theme-context';

const STEPS = [
  { key: 'photo', label: 'Photo', icon: 'camera' as const },
  { key: 'details', label: 'Details', icon: 'person' as const },
  { key: 'plan', label: 'Plan', icon: 'card' as const },
] as const;

type Props = {
  step: 0 | 1 | 2;
  onStepPress?: (index: 0 | 1 | 2) => void;
};

export function StepIndicator({ step, onStepPress }: Props) {
  const { colors } = useAppTheme();

  return (
    <View className="mb-5 flex-row gap-2">
      {STEPS.map((item, index) => {
        const active = index === step;
        const done = index < step;
        const content = (
          <>
            {done ? (
              <Ionicons
                name="checkmark"
                size={14}
                color={active ? '#FFFFFF' : colors.primary}
              />
            ) : (
              <Ionicons
                name={item.icon}
                size={14}
                color={active ? '#FFFFFF' : colors.muted}
              />
            )}
            <Text
              style={{
                fontFamily: active ? 'Poppins_600SemiBold' : 'Poppins_400Regular',
                fontSize: 12,
                color: active ? '#FFFFFF' : colors.muted,
              }}
            >
              {item.label}
            </Text>
          </>
        );

        const style = {
          flex: 1,
          flexDirection: 'row' as const,
          alignItems: 'center' as const,
          justifyContent: 'center' as const,
          gap: 6,
          borderRadius: 999,
          paddingVertical: 10,
          backgroundColor: active ? colors.primary : colors.elevated,
        };

        if (onStepPress) {
          return (
            <Pressable
              key={item.key}
              style={style}
              onPress={() => onStepPress(index as 0 | 1 | 2)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${item.label} step`}
            >
              {content}
            </Pressable>
          );
        }

        return (
          <View key={item.key} style={style}>
            {content}
          </View>
        );
      })}
    </View>
  );
}
