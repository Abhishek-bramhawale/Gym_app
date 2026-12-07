import '@/global.css';

import {
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    useFonts,
} from '@expo-google-fonts/poppins';
import { Session } from '@supabase/supabase-js';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isRunningInExpoGo } from 'expo';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { SplashIntro } from '@/components/ui/splash-intro';
import { AppToast } from '@/components/ui/toast';
import { ANDROID_NAV_BAR_BG, applyAndroidAppNavBar } from '@/lib/android-nav-bar';
import { checkAndNotifyAppUpdate } from '@/lib/app-update-notify';
import { floatingTabBarBottomPad } from '@/lib/floating-tab-bar';
import {
    getNotificationScreenFromData,
    registerForPushNotifications,
} from '@/lib/push-notifications';
import { syncStatusBarFromTheme } from '@/lib/status-bar';
import { supabase } from '@/lib/supabase';
import { ThemeProvider, useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Expo Go / already-prevented — safe to ignore
});

if (!isRunningInExpoGo()) {
  try {
    SplashScreen.setOptions({ duration: 0, fade: false });
  } catch {
    // ignore
  }
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function RootNavigator() {
  const [session, setSession] = useState<Session | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [routeReady, setRouteReady] = useState(false);
  const segments = useSegments();
  const router = useRouter();
  const { isDark, colors } = useAppTheme();
  const insets = useSafeAreaInsets();

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  const bootReady = isReady && fontsLoaded;

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session);
      })
      .catch(() => {
        // Storage/network error: continue as signed-out so boot never hangs
        setSession(null);
      })
      .finally(() => {
        setIsReady(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Auth redirects can run once boot is ready even while splash overlays
  useEffect(() => {
    if (!bootReady) return;

    const inAuthGroup = segments[0] === '(auth)';

    if (!session && !inAuthGroup) {
      router.replace('/(auth)/login');
    } else if (session && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [session, segments, bootReady, router]);

  const showToast = useUiStore((s) => s.showToast);

  // Push + OTA check run only AFTER the splash is gone (never during the animation),
  // when the JS thread is idle, and not in Expo Go.
  // InteractionManager was removed in RN 0.87 — use requestIdleCallback instead.
  useEffect(() => {
    if (!session || !splashDone) return;
    if (Platform.OS === 'web' || isRunningInExpoGo()) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    const idleId = requestIdleCallback(
      () => {
        timer = setTimeout(() => {
          try {
            void registerForPushNotifications()
              .then((result) => {
                if (result.token) {
                  console.log('[push] registered', result.token.slice(0, 28) + '…');
                } else if (result.error) {
                  console.warn('[push]', result.error);
                  showToast(`Push: ${result.error}`);
                }
              })
              .catch((err) => {
                console.warn('[push]', err);
              });

            void checkAndNotifyAppUpdate({ showToast }).catch((err) => {
              console.warn('[app-update]', err);
            });
          } catch (err) {
            console.warn('[boot-idle]', err);
          }
        }, 800);
      },
      { timeout: 2000 }
    );

    return () => {
      cancelIdleCallback(idleId);
      if (timer) clearTimeout(timer);
    };
  }, [session, splashDone, showToast]);

  const handledInitialPush = useRef(false);
  useEffect(() => {
    if (!bootReady || !splashDone || !session) return;
    // expo-notifications response APIs are native-only
    if (Platform.OS === 'web') return;

    function openFromResponse(response: Notifications.NotificationResponse | null) {
      if (!response) return;
      const path = getNotificationScreenFromData(response.notification.request.content.data);
      if (path) router.push(path as '/notifications');
    }

    if (!handledInitialPush.current) {
      handledInitialPush.current = true;
      void Notifications.getLastNotificationResponseAsync()
        .then(openFromResponse)
        .catch(() => {});
    }

    const sub = Notifications.addNotificationResponseReceivedListener(openFromResponse);
    return () => sub.remove();
  }, [bootReady, splashDone, session, router]);

  const handleSplashFinish = useCallback(() => {
    setSplashDone(true);
  }, []);

  const onRouteLayout = useCallback(() => {
    setRouteReady(true);
  }, []);

  // Keep OS status-bar icons readable: dark icons on light pages, light on dark.
  // Home hero may force light icons while focused — sync respects that override.
  useEffect(() => {
    if (!splashDone) {
      StatusBar.setStyle('light');
      return;
    }
    syncStatusBarFromTheme(isDark);
    applyAndroidAppNavBar();
  }, [isDark, splashDone]);

  // Always mask Android system nav (even when inset reports 0)
  const androidNavFill =
    Platform.OS === 'android' ? floatingTabBarBottomPad(insets.bottom) : 0;

  return (
    <View style={styles.root}>
      {/* Declarative fallback — imperative sync above wins when screens override */}
      <StatusBar style={splashDone ? (isDark ? 'light' : 'dark') : 'light'} />

      {/* App mounts UNDER the splash from the start (opaque black overlay covers it) */}
      <View style={[styles.appLayer, { backgroundColor: colors.bg }]} onLayout={onRouteLayout}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              // Constant: the opaque black overlay covers this until it fades,
              // and a constant value avoids re-rendering the Stack when the splash ends.
              backgroundColor: colors.bg,
            },
          }}
        >
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="index" />
          <Stack.Screen name="add-member" />
          <Stack.Screen name="edit-member" />
          <Stack.Screen name="add-payment" />
          <Stack.Screen name="member/[id]" />
          <Stack.Screen name="receipt/[id]" />
          <Stack.Screen name="appearance" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="notification-settings" />
          <Stack.Screen name="backup-export" />
          <Stack.Screen name="usage" />
          <Stack.Screen name="whatsapp-templates" />
          <Stack.Screen name="plans-pricing" />
          <Stack.Screen name="edit-gym-profile" />
          <Stack.Screen name="change-password" />
          <Stack.Screen name="owner-profile" />
          <Stack.Screen name="app-updates" />
        </Stack>
        {splashDone ? <AppToast /> : null}
      </View>

      {!splashDone ? (
        <SplashIntro
          bootReady={bootReady}
          routeReady={routeReady}
          onFinish={handleSplashFinish}
        />
      ) : null}

      {/* Opaque black under Android system nav so list rows never show through */}
      {androidNavFill > 0 ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: androidNavFill,
            backgroundColor: ANDROID_NAV_BAR_BG,
            zIndex: 10_000,
            elevation: 10_000,
          }}
        />
      ) : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <RootNavigator />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  appLayer: {
    flex: 1,
    backgroundColor: '#000000',
  },
});