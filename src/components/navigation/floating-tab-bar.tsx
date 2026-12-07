import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { ANDROID_NAV_BAR_BG } from '@/lib/android-nav-bar';
import { FLOATING_TAB_BAR_BODY, FLOATING_TAB_BAR_MIN_BOTTOM_INSET, floatingTabBarBottomPad } from '@/lib/floating-tab-bar';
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
  const { colors, isDark } = useAppTheme();
  const safeInsets = useSafeAreaInsets();
  // Lift bar off gray page bg — card alone blends on slate/mono themes
  const barBg = isDark ? colors.elevated : '#FFFFFF';
  const inactive = isDark ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.45)';
  const quickOpen = useUiStore((s) => s.quickActionsOpen);
  const openQuick = useUiStore((s) => s.openQuickActions);
  const closeQuick = useUiStore((s) => s.closeQuickActions);
  // Max of both inset sources — RN tab insets and safe-area can disagree on Android
  const bottomPad = floatingTabBarBottomPad(Math.max(insets.bottom, safeInsets.bottom));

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
        paddingBottom: bottomPad,
        zIndex: 100,
        elevation: 100,
      }}
    >
      {/* Page-color band behind the pill only (not over the +) */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: bottomPad,
          height: FLOATING_TAB_BAR_BODY,
          backgroundColor: colors.bg,
        }}
      />
      {/* System-nav band — only when the OS reports a real inset (edge-to-edge) */}
      {Platform.OS === 'android' && bottomPad > FLOATING_TAB_BAR_MIN_BOTTOM_INSET + 4 ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: bottomPad - FLOATING_TAB_BAR_MIN_BOTTOM_INSET,
            backgroundColor: ANDROID_NAV_BAR_BG,
          }}
        />
      ) : null}
      <View
        style={{
          height: FLOATING_TAB_BAR_BODY,
          justifyContent: 'flex-end',
          overflow: 'visible',
          zIndex: 1,
        }}
      >
        <View
          style={{
            height: 64,
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: 28,
            backgroundColor: barBg,
            borderWidth: 1,
            borderColor: colors.border,
            shadowColor: '#000',
            shadowOpacity: isDark ? 0.5 : 0.14,
            shadowRadius: 16,
            shadowOffset: { width: 0, height: 6 },
            elevation: 14,
            zIndex: 1,
          }}
        >
          {left.map((tab) => (
            <TabItem key={tab.name} {...tab} />
          ))}
          <View className="w-16" />
          {right.map((tab) => (
            <TabItem key={tab.name} {...tab} />
          ))}
        </View>

        {/* Elevation must beat the pill (14) or Android 9 draws + behind the white bar */}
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
            elevation: 28,
            zIndex: 20,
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
