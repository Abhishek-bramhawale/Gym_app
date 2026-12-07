import { Tabs } from 'expo-router';
import { Dimensions, Easing } from 'react-native';

import { QuickActionsSheet } from '@/components/home/quick-actions-sheet';
import { FloatingTabBar } from '@/components/navigation/floating-tab-bar';
import { useAppTheme } from '@/lib/theme-context';

const SLIDE_DISTANCE = Dimensions.get('window').width * 0.35;

export default function TabsLayout() {
  const { colors } = useAppTheme();

  return (
    <>
      <Tabs
        // Keep both tabs mounted during reverse slides so the outgoing page
        // stays visible under the fading incoming page (avoids a blank snap).
        detachInactiveScreens={false}
        tabBar={(props) => <FloatingTabBar {...(props as any)} />}
        screenOptions={{
          headerShown: false,
          freezeOnBlur: false,
          sceneStyle: { backgroundColor: colors.bg },
          animation: 'shift',
          transitionSpec: {
            animation: 'timing',
            config: {
              duration: 280,
              easing: Easing.inOut(Easing.cubic),
            },
          },
          // Same curve both ways: incoming starts invisible + offset, fades
          // and settles at center; outgoing slides out the opposite side.
          sceneStyleInterpolator: ({ current }) => ({
            sceneStyle: {
              backgroundColor: colors.bg,
              opacity: current.progress.interpolate({
                inputRange: [-1, 0, 1],
                outputRange: [0, 1, 0],
                extrapolate: 'clamp',
              }),
              transform: [
                {
                  translateX: current.progress.interpolate({
                    inputRange: [-1, 0, 1],
                    outputRange: [-SLIDE_DISTANCE, 0, SLIDE_DISTANCE],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            },
          }),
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
