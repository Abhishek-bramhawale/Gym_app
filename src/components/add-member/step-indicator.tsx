import { Ionicons } from '@expo/vector-icons';
import { Text, View, Pressable } from 'react-native';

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
  return (
    <View className="mb-5 flex-row gap-2">
      {STEPS.map((item, index) => {
        const active = index === step;
        const done = index < step;
        const content = (
          <>
            {done ? (
              <Ionicons name="checkmark" size={14} color={active ? '#FFFFFF' : '#E0301E'} />
            ) : (
              <Ionicons
                name={item.icon}
                size={14}
                color={active ? '#FFFFFF' : '#9CA3AF'}
              />
            )}
            <Text
              className={`text-xs ${active ? 'text-white' : 'text-app-muted dark:text-dark-muted'}`}
              style={{ fontFamily: active ? 'Poppins_600SemiBold' : 'Poppins_400Regular' }}
            >
              {item.label}
            </Text>
          </>
        );

        const className = `flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2.5 ${
          active ? 'bg-primary' : 'bg-app-chip dark:bg-dark-elevated'
        }`;

        if (onStepPress) {
          return (
            <Pressable
              key={item.key}
              className={className}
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
          <View key={item.key} className={className}>
            {content}
          </View>
        );
      })}
    </View>
  );
}
