import { Ionicons } from '@expo/vector-icons';
import { isRunningInExpoGo } from 'expo';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SettingsRow } from '@/components/more/settings-row';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { useFloatingTabBarClearance } from '@/lib/floating-tab-bar';
import { loadGymProfile } from '@/lib/settings-storage';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';
import { getPreset } from '@/lib/theme-presets';

// Only import expo-updates outside Expo Go (where OTA updates are supported)
let Updates: typeof import('expo-updates') | null = null;
if (!isRunningInExpoGo()) {
  try {
    Updates = require('expo-updates');
  } catch {
    // ignore
  }
}

function formatUpdateWhenIST(date: Date | null | undefined): string | null {
  if (!date) return null;
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date)} IST`;
}

export default function MoreScreen() {
  const router = useRouter();
  const { colors, presetId, mode } = useAppTheme();
  const listBottomPad = useFloatingTabBarClearance();
  const [gymName, setGymName] = useState('HI-FI FITNESS');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const updateSubtitle = useMemo(() => {
    if (!Updates) {
      return 'Development build';
    }
    const when = formatUpdateWhenIST(Updates.createdAt);
    if (Updates.isEmbeddedLaunch) {
      return when ? `Built-in APK · ${when}` : 'Built-in OTA';
    }
    return when ? `OTA · updated ${when}` : 'OTA update installed';
  }, []);

  useEffect(() => {
    void loadGymProfile().then((p) => {
      setGymName(p.gym_name);
      setLogoUrl(p.logo_url);
    });
  }, []);

  function confirmLogout() {
    Alert.alert('Log out?', 'You will need to sign in again to manage the gym.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Log out',
        style: 'destructive',
        onPress: () => void supabase.auth.signOut(),
      },
    ]);
  }

  const preset = getPreset(presetId);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: listBottomPad }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={{
            fontFamily: 'Poppins_700Bold',
            fontSize: 28,
            color: colors.text,
            marginTop: 8,
            marginBottom: 16,
          }}
        >
          More
        </Text>

        {/* Gym profile */}
        <PressableHighlight
          onPress={() => router.push('/edit-gym-profile')}
          radius={24}
          style={{
            backgroundColor: colors.card,
            padding: 16,
            flexDirection: 'row',
            alignItems: 'center',
            marginBottom: 16,
          }}
        >
          <Image
            source={logoUrl ? { uri: logoUrl } : require('@/assets/images/logo.png')}
            style={{ width: 56, height: 56, borderRadius: 16 }}
            contentFit="cover"
          />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 17, color: colors.text }}>
              {gymName}
            </Text>
            <Text
              style={{
                fontFamily: 'Poppins_400Regular',
                fontSize: 13,
                color: colors.muted,
                marginTop: 2,
              }}
            >
              Owner · Edit gym profile
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </PressableHighlight>

        {/* Settings group */}
        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 13,
            color: colors.muted,
            marginBottom: 8,
            marginLeft: 4,
          }}
        >
          Settings
        </Text>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            overflow: 'hidden',
            marginBottom: 16,
          }}
        >
          <SettingsRow
            first
            icon="pricetags"
            iconColor="#FFFFFF"
            iconBg="#8B5CF6"
            title="Plans & Pricing"
            subtitle="Membership plans and rates"
            onPress={() => router.push('/plans-pricing')}
          />
          <SettingsRow
            icon="logo-whatsapp"
            iconColor="#FFFFFF"
            iconBg="#25D366"
            title="WhatsApp Templates"
            subtitle="Expiry, receipt & birthday messages"
            onPress={() => router.push('/whatsapp-templates')}
          />
          <SettingsRow
            icon="notifications"
            iconColor="#FFFFFF"
            iconBg="#F59E0B"
            title="Notification Settings"
            subtitle="Reminders and alerts"
            onPress={() => router.push('/notification-settings')}
          />
          <SettingsRow
            icon="cloud-download"
            iconColor="#FFFFFF"
            iconBg="#3B82F6"
            title="Backup & Export"
            subtitle="Download CSV of gym data"
            onPress={() => router.push('/backup-export')}
          />
          <SettingsRow
            icon="speedometer"
            iconColor="#FFFFFF"
            iconBg="#6366F1"
            title="Usage"
            subtitle="Database, storage & Cloudinary"
            onPress={() => router.push('/usage')}
            last
          />
        </View>

        {/* App updates */}
        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 13,
            color: colors.muted,
            marginBottom: 8,
            marginLeft: 4,
          }}
        >
          App
        </Text>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            overflow: 'hidden',
            marginBottom: 16,
          }}
        >
          <SettingsRow
            first
            last
            icon="cloud-upload"
            iconColor="#FFFFFF"
            iconBg="#0EA5E9"
            title="App updates"
            subtitle={updateSubtitle}
            onPress={() => router.push('/app-updates')}
          />
        </View>

        {/* Appearance */}
        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 13,
            color: colors.muted,
            marginBottom: 8,
            marginLeft: 4,
          }}
        >
          Look & feel
        </Text>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            overflow: 'hidden',
            marginBottom: 16,
          }}
        >
          <SettingsRow
            first
            last
            icon="color-palette"
            iconColor="#FFFFFF"
            iconBg="#14B8A6"
            title="Appearance"
            subtitle={`${preset.name} · ${mode === 'dark' ? 'Dark' : 'Light'}`}
            onPress={() => router.push('/appearance')}
          />
        </View>

        {/* Logout */}
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            overflow: 'hidden',
          }}
        >
          <SettingsRow
            first
            last
            icon="log-out"
            iconColor="#FFFFFF"
            iconBg="#EF4444"
            title="Log out"
            onPress={confirmLogout}
            danger
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
