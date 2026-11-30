import { Stack } from 'expo-router';

import { useAppTheme } from '@/lib/theme-context';

export default function AuthLayout() {
  const { isDark } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: isDark ? '#000000' : '#F7F7F8' },
      }}
    />
  );
}
