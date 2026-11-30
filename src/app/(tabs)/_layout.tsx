import { Tabs } from 'expo-router';

import { QuickActionsSheet } from '@/components/home/quick-actions-sheet';
import { FloatingTabBar } from '@/components/navigation/floating-tab-bar';
import { useAppTheme } from '@/lib/theme-context';

export default function TabsLayout() {
  const { isDark } = useAppTheme();

  return (
    <>
      <Tabs
        tabBar={(props) => <FloatingTabBar {...(props as any)} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: isDark ? '#000000' : '#F7F7F8' },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="members" options={{ title: 'Members' }} />
        <Tabs.Screen name="payments" options={{ title: 'Payments' }} />
        <Tabs.Screen name="more" options={{ title: 'More' }} />
      </Tabs>
      <QuickActionsSheet />
    </>
  );
}
