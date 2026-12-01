import { Tabs } from 'expo-router';

import { QuickActionsSheet } from '@/components/home/quick-actions-sheet';
import { FloatingTabBar } from '@/components/navigation/floating-tab-bar';
import { useAppTheme } from '@/lib/theme-context';

export default function TabsLayout() {
  const { colors } = useAppTheme();

  return (
    <>
      <Tabs
        tabBar={(props) => <FloatingTabBar {...(props as any)} />}
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.bg },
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
