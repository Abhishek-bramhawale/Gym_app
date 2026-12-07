import { Ionicons } from '@expo/vector-icons';
import { isRunningInExpoGo } from 'expo';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { useAppTheme } from '@/lib/theme-context';

// Only import expo-updates outside Expo Go
let Updates: typeof import('expo-updates') | null = null;
if (!isRunningInExpoGo()) {
  try {
    Updates = require('expo-updates');
  } catch {
    // ignore
  }
}

function formatWhenIST(date: Date | null | undefined): string {
  if (!date) return 'Unknown';
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date)} IST`;
}

function shortId(id: string | null | undefined): string {
  if (!id) return '—';
  return id.slice(0, 8);
}

function messageFromManifest(manifest: object | null | undefined): string | null {
  if (!manifest || typeof manifest !== 'object') return null;
  const meta = (manifest as { metadata?: Record<string, unknown> }).metadata;
  const msg = meta?.updateMessage;
  return typeof msg === 'string' && msg.trim() ? msg.trim() : null;
}

function InfoRow({ label, value }: { label: string; value: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ paddingVertical: 12, gap: 4 }}>
      <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: colors.muted }}>
        {label}
      </Text>
      <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 14, color: colors.text }}>
        {value}
      </Text>
    </View>
  );
}

export default function AppUpdatesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  
  // Get update state if available, otherwise provide defaults
  const updateState = Updates?.useUpdates?.() ?? {
    currentlyRunning: { isEmbeddedLaunch: true, createdAt: null, manifest: null },
    isUpdateAvailable: false,
    isUpdatePending: false,
    isChecking: false,
    isDownloading: false,
    checkError: null,
    downloadError: null,
    availableUpdate: null,
  };

  const {
    currentlyRunning,
    isUpdateAvailable,
    isUpdatePending,
    isChecking,
    isDownloading,
    checkError,
    downloadError,
    availableUpdate,
  } = updateState;

  const [busy, setBusy] = useState(false);

  const runningMessage = messageFromManifest(currentlyRunning.manifest as object | undefined);
  const availableMessage = availableUpdate
    ? messageFromManifest(availableUpdate.manifest as object | undefined)
    : null;

  const updatesSupported =
    Platform.OS !== 'web' && Updates && Updates.isEnabled && !__DEV__;

  const check = useCallback(async () => {
    if (!updatesSupported || busy || !Updates) return;
    setBusy(true);
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        Alert.alert('Up to date', 'This phone already has the latest update for this build.');
      }
    } catch (e) {
      Alert.alert(
        'Check failed',
        e instanceof Error ? e.message : 'Could not reach the update server.'
      );
    } finally {
      setBusy(false);
    }
  }, [busy, updatesSupported]);

  const downloadAndRestart = useCallback(async () => {
    if (!updatesSupported || busy || !Updates) return;
    setBusy(true);
    try {
      const result = await Updates.fetchUpdateAsync();
      if (result.isNew || isUpdatePending) {
        await Updates.reloadAsync();
        return;
      }
      Alert.alert('No update applied', 'Nothing new was downloaded.');
    } catch (e) {
      Alert.alert(
        'Download failed',
        e instanceof Error ? e.message : 'Could not download the update.'
      );
    } finally {
      setBusy(false);
    }
  }, [busy, isUpdatePending, updatesSupported]);

  const working = busy || isChecking || isDownloading;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 8,
          paddingVertical: 8,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={{ padding: 8 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text
          style={{
            fontFamily: 'Poppins_700Bold',
            fontSize: 18,
            color: colors.text,
            marginLeft: 4,
          }}
        >
          App updates
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={{
            fontFamily: 'Poppins_400Regular',
            fontSize: 13,
            color: colors.muted,
            marginBottom: 16,
            marginTop: 4,
          }}
        >
          See which update this phone is running, and check for a newer one.
        </Text>

        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            paddingHorizontal: 16,
            marginBottom: 16,
          }}
        >
          <InfoRow
            label="Currently running"
            value={
              currentlyRunning.isEmbeddedLaunch
                ? 'Built-in APK (no OTA applied yet)'
                : 'Downloaded update (OTA)'
            }
          />
          <View style={{ height: 1, backgroundColor: colors.border }} />
          <InfoRow
            label="Updated / published"
            value={formatWhenIST(currentlyRunning.createdAt ?? Updates?.createdAt)}
          />
          <View style={{ height: 1, backgroundColor: colors.border }} />
          <InfoRow
            label="Update message"
            value={runningMessage ?? (currentlyRunning.isEmbeddedLaunch ? 'Original build' : '—')}
          />
          <View style={{ height: 1, backgroundColor: colors.border }} />
          <InfoRow
            label="Update ID"
            value={shortId(currentlyRunning.updateId ?? Updates?.updateId)}
          />
          <View style={{ height: 1, backgroundColor: colors.border }} />
          <InfoRow
            label="Channel"
            value={currentlyRunning.channel ?? Updates?.channel ?? '—'}
          />
          <View style={{ height: 1, backgroundColor: colors.border }} />
          <InfoRow
            label="Runtime"
            value={currentlyRunning.runtimeVersion ?? Updates?.runtimeVersion ?? '—'}
          />
        </View>

        {!updatesSupported ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 24,
              padding: 16,
              marginBottom: 16,
            }}
          >
            <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 14, color: colors.text }}>
              Manual updates are only available in the installed preview/production APK (not Expo
              Go / development).
            </Text>
          </View>
        ) : null}

        {isUpdateAvailable || isUpdatePending ? (
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 24,
              padding: 16,
              marginBottom: 16,
              borderWidth: 1,
              borderColor: colors.primary,
            }}
          >
            <Text
              style={{
                fontFamily: 'Poppins_600SemiBold',
                fontSize: 15,
                color: colors.primary,
                marginBottom: 8,
              }}
            >
              {isUpdatePending ? 'Update downloaded — restart to apply' : 'Newer update available'}
            </Text>
            <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 13, color: colors.muted }}>
              {availableMessage
                ? availableMessage
                : availableUpdate?.createdAt
                  ? `Published ${formatWhenIST(availableUpdate.createdAt)}`
                  : 'A newer package is ready on the server.'}
            </Text>
          </View>
        ) : null}

        {checkError ? (
          <Text
            style={{
              fontFamily: 'Poppins_400Regular',
              fontSize: 12,
              color: '#EF4444',
              marginBottom: 8,
            }}
          >
            Check error: {checkError.message}
          </Text>
        ) : null}
        {downloadError ? (
          <Text
            style={{
              fontFamily: 'Poppins_400Regular',
              fontSize: 12,
              color: '#EF4444',
              marginBottom: 8,
            }}
          >
            Download error: {downloadError.message}
          </Text>
        ) : null}

        <PressableHighlight
          disabled={!updatesSupported || working}
          onPress={() => void check()}
          radius={24}
          style={{
            backgroundColor: colors.card,
            paddingVertical: 16,
            paddingHorizontal: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 10,
            marginBottom: 12,
            opacity: !updatesSupported || working ? 0.6 : 1,
          }}
        >
          {isChecking || busy ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Ionicons name="refresh" size={18} color={colors.primary} />
          )}
          <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.primary }}>
            Check for updates
          </Text>
        </PressableHighlight>

        {isUpdateAvailable || isUpdatePending ? (
          <PressableHighlight
            disabled={!updatesSupported || working}
            onPress={() => void downloadAndRestart()}
            radius={24}
            style={{
              backgroundColor: colors.primary,
              paddingVertical: 16,
              paddingHorizontal: 16,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              opacity: working ? 0.7 : 1,
            }}
          >
            {isDownloading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Ionicons name="cloud-download" size={18} color="#FFFFFF" />
            )}
            <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: '#FFFFFF' }}>
              {isUpdatePending ? 'Restart to apply' : 'Download & restart'}
            </Text>
          </PressableHighlight>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
