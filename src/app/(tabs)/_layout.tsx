import { Stack } from 'expo-router';

export default function TabsLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#FFFFFF' },
        headerTintColor: '#111111',
        headerShadowVisible: false,
        contentStyle: { backgroundColor: '#F7F7F8' },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'HI-FI FITNESS' }} />
    </Stack>
  );
}
