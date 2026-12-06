import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { Bone, SkeletonPulse } from '@/components/ui/skeleton';
import { fetchUsageStats, type UsageStats } from '@/lib/queries/usage-stats';
import { useAppTheme } from '@/lib/theme-context';

const DB_LIMIT_MB = 500;
const STORAGE_LIMIT_MB = 1024; // 1 GB free tier
const CLOUDINARY_CREDITS_FALLBACK = 25;

function formatMb(mb: number): string {
  if (mb >= 1024) {
    const gb = mb / 1024;
    return `${gb >= 10 ? gb.toFixed(1) : gb.toFixed(2)} GB`;
  }
  if (mb >= 100) return `${Math.round(mb)} MB`;
  return `${mb.toFixed(1)} MB`;
}

function clampRatio(used: number, limit: number): number {
  if (limit <= 0) return 0;
  return Math.min(1, Math.max(0, used / limit));
}

function UsageCardSkeleton() {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: 20,
        padding: 16,
        marginBottom: 12,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Bone width={40} height={40} radius={12} />
        <Bone width="40%" height={14} />
      </View>
      <Bone width="70%" height={12} />
      <Bone width="100%" height={8} radius={4} />
    </View>
  );
}

function ProgressBar({ ratio, color }: { ratio: number; color: string }) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        height: 8,
        borderRadius: 4,
        backgroundColor: colors.elevated,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: '100%',
          width: `${Math.round(ratio * 100)}%`,
          backgroundColor: color,
          borderRadius: 4,
        }}
      />
    </View>
  );
}

function UsageCard({
  icon,
  iconBg,
  title,
  subtitle,
  ratio,
  barColor,
  error,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  title: string;
  subtitle: string;
  ratio: number;
  barColor: string;
  error?: string | null;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderRadius: 20,
        padding: 16,
        marginBottom: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <View
          style={{
            height: 40,
            width: 40,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: iconBg,
          }}
        >
          <Ionicons name={icon} size={20} color="#FFFFFF" />
        </View>
        <Text style={{ flex: 1, fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: colors.text }}>
          {title}
        </Text>
      </View>

      {error ? (
        <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 13, color: colors.primary }}>
          Couldn’t load — {error}
        </Text>
      ) : (
        <>
          <Text
            style={{
              fontFamily: 'Poppins_400Regular',
              fontSize: 13,
              color: colors.muted,
              marginBottom: 10,
            }}
          >
            {subtitle}
          </Text>
          <ProgressBar ratio={ratio} color={barColor} />
        </>
      )}
    </View>
  );
}

export default function UsageScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [fatalError, setFatalError] = useState<string | null>(null);

  const load = useCallback(async (mode: 'open' | 'refresh') => {
    if (mode === 'open') {
      setLoading(true);
      setFatalError(null);
    } else {
      setRefreshing(true);
    }
    try {
      const next = await fetchUsageStats();
      setStats(next);
      setFatalError(null);
    } catch (e) {
      setFatalError(e instanceof Error ? e.message : 'Failed to load usage');
      if (mode === 'open') setStats(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Fresh fetch every time this screen is focused (no React Query cache)
  useFocusEffect(
    useCallback(() => {
      void load('open');
    }, [load])
  );

  const dbUsed = stats?.db_size_mb;
  const storageUsed = stats?.storage_mb;
  const cldStorage = stats?.cloudinary_storage_mb;
  const creditsUsed = stats?.cloudinary_credits_used;
  const creditsLimit = stats?.cloudinary_credits_limit ?? CLOUDINARY_CREDITS_FALLBACK;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingBottom: 8,
          gap: 12,
        }}
      >
        <PressableHighlight
          onPress={() => router.back()}
          radius={12}
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </PressableHighlight>
        <Text style={{ flex: 1, fontFamily: 'Poppins_700Bold', fontSize: 20, color: colors.text }}>
          Usage
        </Text>
        <PressableHighlight
          onPress={() => void load('refresh')}
          disabled={loading || refreshing}
          radius={12}
          style={{
            height: 40,
            paddingHorizontal: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            backgroundColor: colors.elevated,
            opacity: loading || refreshing ? 0.6 : 1,
          }}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons name="refresh" size={18} color={colors.text} />
          )}
          <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.text }}>
            Refresh
          </Text>
        </PressableHighlight>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load('refresh')}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <Text
          style={{
            fontFamily: 'Poppins_400Regular',
            fontSize: 13,
            color: colors.muted,
            marginBottom: 16,
          }}
        >
          Live storage and database usage for this gym. Pulled on demand each time you open this
          screen.
        </Text>

        {loading && !stats ? (
          <SkeletonPulse>
            <UsageCardSkeleton />
            <UsageCardSkeleton />
            <UsageCardSkeleton />
          </SkeletonPulse>
        ) : fatalError && !stats ? (
          <PressableHighlight
            onPress={() => void load('open')}
            radius={20}
            style={{
              backgroundColor: colors.card,
              padding: 24,
              alignItems: 'center',
            }}
          >
            <Ionicons name="warning-outline" size={28} color={colors.primary} />
            <Text
              style={{
                marginTop: 10,
                fontFamily: 'Poppins_500Medium',
                fontSize: 14,
                color: colors.text,
                textAlign: 'center',
              }}
            >
              {fatalError}
            </Text>
            <Text
              style={{
                marginTop: 6,
                fontFamily: 'Poppins_400Regular',
                fontSize: 13,
                color: colors.primary,
              }}
            >
              Tap to retry
            </Text>
          </PressableHighlight>
        ) : (
          <>
            <UsageCard
              icon="server"
              iconBg="#6366F1"
              title="Database"
              subtitle={
                dbUsed == null ? '—' : `${formatMb(dbUsed)} of ${formatMb(DB_LIMIT_MB)} used`
              }
              ratio={dbUsed == null ? 0 : clampRatio(dbUsed, DB_LIMIT_MB)}
              barColor="#6366F1"
              error={
                stats?.errors?.database ??
                (dbUsed == null ? 'Database usage unavailable' : null)
              }
            />

            <UsageCard
              icon="folder"
              iconBg="#3B82F6"
              title="File Storage"
              subtitle={
                storageUsed == null
                  ? '—'
                  : `${formatMb(storageUsed)} of ${formatMb(STORAGE_LIMIT_MB)} used`
              }
              ratio={storageUsed == null ? 0 : clampRatio(storageUsed, STORAGE_LIMIT_MB)}
              barColor="#3B82F6"
              error={
                stats?.errors?.storage ??
                (storageUsed == null ? 'Storage usage unavailable' : null)
              }
            />

            <UsageCard
              icon="image"
              iconBg="#EC4899"
              title="Cloudinary"
              subtitle={
                creditsUsed == null
                  ? cldStorage == null
                    ? '—'
                    : `${formatMb(cldStorage)} media storage`
                  : `${creditsUsed % 1 === 0 ? creditsUsed : creditsUsed.toFixed(1)} of ${creditsLimit} credits used this month${
                      cldStorage != null ? ` · ${formatMb(cldStorage)} storage` : ''
                    }`
              }
              ratio={
                creditsUsed == null
                  ? 0
                  : clampRatio(creditsUsed, creditsLimit || CLOUDINARY_CREDITS_FALLBACK)
              }
              barColor="#EC4899"
              error={
                stats?.errors?.cloudinary ??
                (creditsUsed == null && cldStorage == null
                  ? 'Cloudinary usage unavailable'
                  : null)
              }
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
