import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

const STEPS = [
  { key: 'photo', label: 'Photo', icon: 'camera' as const },
  { key: 'details', label: 'Details', icon: 'person' as const },
  { key: 'plan', label: 'Plan', icon: 'card' as const },
] as const;

type Props = {
  step: 0 | 1 | 2;
};

export function StepIndicator({ step }: Props) {
  return (
    <View className="mb-5 flex-row gap-2">
      {STEPS.map((item, index) => {
        const active = index === step;
        const done = index < step;
        return (
          <View
            key={item.key}
            className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2.5 ${
              active ? 'bg-primary' : 'bg-app-chip dark:bg-dark-elevated'
            }`}
          >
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
          </View>
        );
      })}
    </View>
  );
}
