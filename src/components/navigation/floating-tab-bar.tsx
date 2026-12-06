import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Platform, Pressable, Text, View } from 'react-native';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

type TabRoute = { key: string; name: string };

type FloatingTabBarProps = {
  state: {
    index: number;
    routes: TabRoute[];
  };
  emitter: {
    emit: (options: {
      type: 'tabPress';
      target: string;
      canPreventDefault: boolean;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
  insets: { bottom: number };
};

const TABS = [
  { name: 'index', label: 'Home', icon: 'home' as const, iconOutline: 'home-outline' as const },
  {
    name: 'members',
    label: 'Members',
    icon: 'people' as const,
    iconOutline: 'people-outline' as const,
  },
  { name: 'payments', label: 'Payments', icon: 'card' as const, iconOutline: 'card-outline' as const },
  {
    name: 'more',
    label: 'More',
    icon: 'ellipsis-horizontal' as const,
    iconOutline: 'ellipsis-horizontal' as const,
  },
];

export function FloatingTabBar({ state, emitter, navigateToTab, insets }: FloatingTabBarProps) {
  const { colors } = useAppTheme();
  const inactive = colors.muted;
  const quickOpen = useUiStore((s) => s.quickActionsOpen);
  const openQuick = useUiStore((s) => s.openQuickActions);
  const closeQuick = useUiStore((s) => s.closeQuickActions);

  const left = TABS.slice(0, 2);
  const right = TABS.slice(2);

  function go(routeName: string) {
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync();
    }
    const route = state.routes.find((r: TabRoute) => r.name === routeName);
    if (!route) return;
    const event = emitter.emit({
      type: 'tabPress',
      target: route.key,
      canPreventDefault: true,
    });
    if (!event.defaultPrevented) {
      navigateToTab(route.key);
    }
  }

  function TabItem({ name, label, icon, iconOutline }: (typeof TABS)[number]) {
    const focused = state.routes[state.index]?.name === name;
    const color = focused ? colors.primary : inactive;
    // No PressableHighlight on the 4 main tabs — plain press + haptics only
    return (
      <Pressable
        className="flex-1 items-center justify-center gap-1 py-2"
        onPress={() => go(name)}
      >
        <Ionicons name={focused ? icon : iconOutline} size={22} color={color} />
        <Text
          className="text-[11px]"
          style={{ fontFamily: focused ? 'Poppins_600SemiBold' : 'Poppins_400Regular', color }}
        >
          {label}
        </Text>
      </Pressable>
    );
  }

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        paddingHorizontal: 16,
        paddingBottom: Math.max(insets.bottom, 10),
        zIndex: 100,
        elevation: 100,
      }}
    >
      <View className="h-[72px] justify-end">
        <View
          className="h-[64px] flex-row items-center rounded-[28px]"
          style={{ backgroundColor: colors.card }}
        >
          {left.map((tab) => (
            <TabItem key={tab.name} {...tab} />
          ))}
          <View className="w-16" />
          {right.map((tab) => (
            <TabItem key={tab.name} {...tab} />
          ))}
        </View>

        <PressableHighlight
          accessibilityRole="button"
          accessibilityLabel={quickOpen ? 'Close quick actions' : 'Open quick actions'}
          radius={32}
          style={{
            position: 'absolute',
            bottom: 8,
            left: '50%',
            marginLeft: -32,
            height: 64,
            width: 64,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.primary,
            elevation: 8,
            shadowColor: colors.primary,
            shadowOpacity: 0.35,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 4 },
          }}
          onPress={() => {
            if (Platform.OS !== 'web') {
              void Haptics.selectionAsync();
            }
            if (quickOpen) closeQuick();
            else openQuick();
          }}
        >
          <Ionicons name={quickOpen ? 'close' : 'add'} size={32} color="#FFFFFF" />
        </PressableHighlight>
      </View>
    </View>
  );
}
