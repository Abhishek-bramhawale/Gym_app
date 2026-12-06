import '@/global.css';

import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Session } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppToast } from '@/components/ui/toast';
import { SplashIntro } from '@/components/ui/splash-intro';
import {
  getNotificationScreenFromData,
  registerForPushNotifications,
} from '@/lib/push-notifications';
import { ThemeProvider, useAppTheme } from '@/lib/theme-context';
import { supabase } from '@/lib/supabase';
import { useUiStore } from '@/store/ui-store';

SplashScreen.preventAutoHideAsync().catch(() => {
  // Expo Go / already-prevented — safe to ignore
});

if (Constants.appOwnership !== 'expo') {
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

  const [fontsLoaded] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });

  const bootReady = isReady && fontsLoaded;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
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

  useEffect(() => {
    if (!session) return;
    const t = setTimeout(() => {
      void registerForPushNotifications().then((result) => {
        if (result.token) {
          console.log('[push] registered', result.token.slice(0, 28) + '…');
        } else if (result.error) {
          console.warn('[push]', result.error);
          showToast(`Push: ${result.error}`);
        }
      });
    }, 800);
    return () => clearTimeout(t);
  }, [session, showToast]);

  const handledInitialPush = useRef(false);
  useEffect(() => {
    if (!bootReady || !splashDone || !session) return;

    function openFromResponse(response: Notifications.NotificationResponse | null) {
      if (!response) return;
      const path = getNotificationScreenFromData(response.notification.request.content.data);
      if (path) router.push(path as '/notifications');
    }

    if (!handledInitialPush.current) {
      handledInitialPush.current = true;
      void Notifications.getLastNotificationResponseAsync().then(openFromResponse);
    }

    const sub = Notifications.addNotificationResponseReceivedListener(openFromResponse);
    return () => sub.remove();
  }, [bootReady, splashDone, session, router]);

  const handleSplashFinish = useCallback(() => {
    setSplashDone(true);
  }, []);

  const onRouteLayout = useCallback(() => {
    setRouteReady((prev) => {
      if (!prev) console.log('[splash] first route layout');
      return true;
    });
  }, []);

  return (
    <View style={styles.root}>
      <StatusBar
        style={splashDone ? (isDark ? 'light' : 'dark') : 'light'}
        hidden={!splashDone}
      />

      {/* App mounts UNDER the splash from the start (black root until overlay gone) */}
      <View style={styles.appLayer} onLayout={onRouteLayout}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: {
              backgroundColor: splashDone ? colors.bg : '#000000',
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
          <Stack.Screen name="whatsapp-templates" />
          <Stack.Screen name="plans-pricing" />
          <Stack.Screen name="edit-gym-profile" />
          <Stack.Screen name="change-password" />
          <Stack.Screen name="owner-profile" />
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
