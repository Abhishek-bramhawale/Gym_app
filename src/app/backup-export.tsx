import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
import {
  exportMembersCsv,
  exportPaymentsCsv,
  exportTransformationPhotosCsv,
} from '@/lib/csv-export';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

type Job = 'members' | 'payments' | 'photos' | null;

export default function BackupExportScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const [busy, setBusy] = useState<Job>(null);

  async function run(job: Exclude<Job, null>, fn: () => Promise<void>) {
    setBusy(job);
    try {
      await fn();
      showToast('Export ready');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setBusy(null);
    }
  }

  const actions: {
    key: Exclude<Job, null>;
    title: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
  }[] = [
    {
      key: 'members',
      title: 'Export Members (CSV)',
      subtitle: 'All columns from the members table',
      icon: 'people-outline',
      onPress: () => void run('members', exportMembersCsv),
    },
    {
      key: 'payments',
      title: 'Export Payments (CSV)',
      subtitle: 'All columns from the payments table',
      icon: 'card-outline',
      onPress: () => void run('payments', exportPaymentsCsv),
    },
    {
      key: 'photos',
      title: 'Export Transformation Photos (CSV)',
      subtitle: 'Metadata only — member, public id, taken_at',
      icon: 'images-outline',
      onPress: () => void run('photos', exportTransformationPhotosCsv),
    },
  ];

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
        <Pressable
          onPress={() => router.back()}
          style={{
            height: 40,
            width: 40,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={{ flex: 1, fontFamily: 'Poppins_700Bold', fontSize: 20, color: colors.text }}>
          Backup & Export
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <Text
          style={{
            fontFamily: 'Poppins_400Regular',
            fontSize: 13,
            color: colors.muted,
            marginBottom: 16,
          }}
        >
          Manual on-demand CSV export for the owner. Weekly automated database backups run via
          GitHub Actions (Sundays) and land in private Supabase Storage.
        </Text>

        <View style={{ backgroundColor: colors.card, borderRadius: 24, overflow: 'hidden' }}>
          {actions.map((action, index) => {
            const isFirst = index === 0;
            const isLast = index === actions.length - 1;
            return (
            <PressableHighlight
              key={action.key}
              onPress={action.onPress}
              disabled={busy != null}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 14,
                paddingVertical: 16,
                borderBottomWidth: isLast ? 0 : 1,
                borderBottomColor: colors.border,
                opacity: busy && busy !== action.key ? 0.5 : 1,
                gap: 12,
                ...(isFirst && isLast
                  ? { borderRadius: 24 }
                  : {
                      ...(isFirst
                        ? { borderTopLeftRadius: 24, borderTopRightRadius: 24 }
                        : null),
                      ...(isLast
                        ? { borderBottomLeftRadius: 24, borderBottomRightRadius: 24 }
                        : null),
                    }),
              }}
            >
              <View
                style={{
                  height: 44,
                  width: 44,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: colors.primaryMuted,
                }}
              >
                {busy === action.key ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <Ionicons name={action.icon} size={20} color={colors.primary} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.text }}
                >
                  {action.title}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 12,
                    color: colors.muted,
                    marginTop: 2,
                  }}
                >
                  {action.subtitle}
                </Text>
              </View>
              <Ionicons name="share-outline" size={18} color={colors.muted} />
            </PressableHighlight>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
