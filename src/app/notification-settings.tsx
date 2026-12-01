import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  DEFAULT_NOTIFICATION_PREFS,
  loadNotificationPrefs,
  saveNotificationPrefs,
  type NotificationPrefs,
} from '@/lib/settings-storage';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

const ROWS: {
  key: keyof NotificationPrefs;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
}[] = [
  {
    key: 'expiring_today',
    icon: 'alarm-outline',
    title: 'Expiring today',
    description: 'Memberships that end today',
  },
  {
    key: 'expiring_3_days',
    icon: 'time-outline',
    title: 'Expiring in 3 days',
    description: 'Early reminder before expiry',
  },
  {
    key: 'expiring_7_days',
    icon: 'calendar-outline',
    title: 'Expiring in 7 days',
    description: 'Weekly heads-up for renewals',
  },
  {
    key: 'expired_not_renewed',
    icon: 'alert-circle-outline',
    title: 'Expired, not renewed',
    description: 'Follow up on lapsed members',
  },
  {
    key: 'payment_due',
    icon: 'cash-outline',
    title: 'Payment due reminder',
    description: 'Outstanding balance alerts',
  },
  {
    key: 'member_birthday',
    icon: 'gift-outline',
    title: 'Member birthday',
    description: 'Wish members on their birthday',
  },
  {
    key: 'new_member',
    icon: 'person-add-outline',
    title: 'New member joined',
    description: 'Confirmation when a member is added',
  },
];

export default function NotificationSettingsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void loadNotificationPrefs().then((p) => {
      setPrefs(p);
      setLoading(false);
    });
  }, []);

  async function toggle(key: keyof NotificationPrefs) {
    const next = { ...prefs, [key]: !prefs[key] };
    setPrefs(next);
    setSaving(true);
    try {
      await saveNotificationPrefs(next);
    } catch {
      showToast('Could not save preference');
    } finally {
      setSaving(false);
    }
  }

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
          Notifications
        </Text>
        {saving ? <ActivityIndicator color={colors.primary} /> : null}
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 24,
              overflow: 'hidden',
            }}
          >
            {ROWS.map((row, index) => (
              <View
                key={row.key}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 14,
                  paddingVertical: 14,
                  borderBottomWidth: index === ROWS.length - 1 ? 0 : 1,
                  borderBottomColor: colors.border,
                  gap: 12,
                }}
              >
                <View
                  style={{
                    height: 40,
                    width: 40,
                    borderRadius: 12,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: colors.elevated,
                  }}
                >
                  <Ionicons name={row.icon} size={18} color={colors.text} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: colors.text }}
                  >
                    {row.title}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Poppins_400Regular',
                      fontSize: 12,
                      color: colors.muted,
                      marginTop: 2,
                    }}
                  >
                    {row.description}
                  </Text>
                </View>
                <Switch
                  value={prefs[row.key]}
                  onValueChange={() => void toggle(row.key)}
                  trackColor={{ false: colors.elevated, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
