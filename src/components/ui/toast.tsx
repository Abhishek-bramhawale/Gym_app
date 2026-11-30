import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUiStore } from '@/store/ui-store';

export function AppToast() {
  const toast = useUiStore((s) => s.toast);
  const insets = useSafeAreaInsets();

  if (!toast) return null;

  return (
    <View
      pointerEvents="none"
      className="absolute left-4 right-4 z-50 items-center"
      style={{ bottom: insets.bottom + 96 }}
    >
      <View className="rounded-full bg-[#2A2A2A] px-4 py-3">
        <Text className="text-center text-sm text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
          {toast.message}
        </Text>
      </View>
    </View>
  );
}
