import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PaymentsTab } from '@/components/member/payments-tab';
import { PhotosTab } from '@/components/member/photos-tab';
import { ageFromDob } from '@/lib/add-days';
import { openCall, openWhatsApp } from '@/lib/contact';
import { formatINR } from '@/lib/format';
import { formatDayMonth, todayIST } from '@/lib/ist';
import { capturePhoto, pickFromGallery } from '@/lib/image';
import { planLabel } from '@/lib/member-status';
import { fetchMemberDetail } from '@/lib/queries/member-detail';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

const TABS = ['Overview', 'Payments', 'Photos', 'History'] as const;

export default function MemberProfileScreen() {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isDark } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const initialTab = TABS.includes(tabParam as (typeof TABS)[number])
    ? (tabParam as (typeof TABS)[number])
    : 'Overview';
  const [tab, setTab] = useState<(typeof TABS)[number]>(initialTab);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (TABS.includes(tabParam as (typeof TABS)[number])) {
      setTab(tabParam as (typeof TABS)[number]);
    }
  }, [tabParam]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['member-detail', id],
    queryFn: () => fetchMemberDetail(id),
    enabled: !!id,
  });

  async function changePhoto(source: 'camera' | 'gallery') {
    if (!id) return;
    const uri = source === 'camera' ? await capturePhoto() : await pickFromGallery();
    if (!uri) return;

    setUploading(true);
    try {
      const path = `${id}/${Date.now()}.jpg`;
      const response = await fetch(uri);
      const blob = await response.blob();
      const { error: upErr } = await supabase.storage
        .from('member-avatars')
        .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
      if (upErr) throw upErr;
      const { data: pub } = supabase.storage.from('member-avatars').getPublicUrl(path);
      const { error: updErr } = await supabase
        .from('members')
        .update({ photo_url: pub.publicUrl })
        .eq('id', id);
      if (updErr) throw updErr;
      await queryClient.invalidateQueries({ queryKey: ['member-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Photo update failed');
    } finally {
      setUploading(false);
    }
  }

  function statusPillText() {
    if (!data) return '';
    if (!data.end_date || data.status === 'none') return 'No plan';
    if (data.status === 'active') return `Active · till ${formatDayMonth(data.end_date)}`;
    if (data.status === 'expiring') {
      if (data.days_to_expiry === 0) return 'Expiring · today';
      return `Expiring · in ${data.days_to_expiry} day${data.days_to_expiry === 1 ? '' : 's'}`;
    }
    return `Expired · ${formatDayMonth(data.end_date)}`;
  }

  function statusColor() {
    if (!data) return '#9CA3AF';
    if (data.status === 'active') return '#22C55E';
    if (data.status === 'expiring') return '#F59E0B';
    if (data.status === 'expired') return '#E0301E';
    return '#9CA3AF';
  }

  const whatsappNumber = data?.whatsapp || data?.phone || '';
  const sameWa = data && data.whatsapp && data.whatsapp.replace(/\D/g, '') === data.phone.replace(/\D/g, '');
  const age = data?.dob ? ageFromDob(data.dob, todayIST()) : null;
  const due = Number(data?.latest_payment?.due_amount ?? 0);

  return (
    <SafeAreaView className="flex-1 bg-app-bg dark:bg-dark-bg">
      <View className="flex-row items-center justify-between px-4 pb-2 pt-1">
        <Pressable
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated"
        >
          <Ionicons name="arrow-back" size={20} color={isDark ? '#FFF' : '#1A1A1A'} />
        </Pressable>
        <Text className="text-lg text-app-text dark:text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
          Member
        </Text>
        <View className="flex-row gap-2">
          <Pressable
            className="h-10 w-10 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated"
            onPress={() => showToast('Coming soon')}
          >
            <Ionicons name="create-outline" size={18} color={isDark ? '#FFF' : '#1A1A1A'} />
          </Pressable>
          <Pressable
            className="h-10 w-10 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated"
            onPress={() => showToast('Coming soon')}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={isDark ? '#FFF' : '#1A1A1A'} />
          </Pressable>
        </View>
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#E0301E" />
        </View>
      ) : error || !data ? (
        <Pressable className="flex-1 items-center justify-center px-6" onPress={() => refetch()}>
          <Text className="text-primary" style={{ fontFamily: 'Poppins_500Medium' }}>
            Couldn’t load member. Tap to retry.
          </Text>
        </Pressable>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }} className="px-4">
          <View className="mb-3 items-center pt-2">
            <View
              className="relative mb-3"
              style={{
                shadowColor: '#E0301E',
                shadowOpacity: 0.45,
                shadowRadius: 20,
              }}
            >
              {data.photo_url ? (
                <Image
                  source={{ uri: data.photo_url }}
                  style={{
                    width: 120,
                    height: 120,
                    borderRadius: 60,
                    borderWidth: 3,
                    borderColor: '#E0301E',
                  }}
                  contentFit="cover"
                />
              ) : (
                <View
                  className="h-[120px] w-[120px] items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated"
                  style={{ borderWidth: 3, borderColor: '#E0301E' }}
                >
                  <Ionicons name="person" size={48} color="#9CA3AF" />
                </View>
              )}
              <Pressable
                className="absolute bottom-1 right-1 h-8 w-8 items-center justify-center rounded-full bg-primary"
                onPress={() => {
                  // Prefer gallery for change; camera available via long-press later
                  void changePhoto('gallery');
                }}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Ionicons name="camera" size={14} color="#FFF" />
                )}
              </Pressable>
            </View>

            <Text
              className="text-2xl text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_700Bold' }}
            >
              {data.full_name}
            </Text>
            <View
              className="mt-2 rounded-full px-3 py-1.5"
              style={{ backgroundColor: `${statusColor()}33` }}
            >
              <Text style={{ fontFamily: 'Poppins_600SemiBold', color: statusColor(), fontSize: 12 }}>
                {statusPillText()}
              </Text>
            </View>
          </View>

          <View className="mb-5 flex-row justify-between px-2">
            {[
              {
                key: 'call',
                label: 'Call',
                icon: 'call' as const,
                bg: 'bg-app-chip dark:bg-dark-elevated',
                color: isDark ? '#FFF' : '#1A1A1A',
                onPress: () => openCall(data.phone),
              },
              {
                key: 'wa',
                label: 'WhatsApp',
                icon: 'logo-whatsapp' as const,
                bg: 'bg-[#25D366]',
                color: '#FFFFFF',
                onPress: () => openWhatsApp(whatsappNumber),
              },
              {
                key: 'renew',
                label: 'Renew',
                icon: 'refresh' as const,
                bg: 'bg-primary',
                color: '#FFFFFF',
                onPress: () =>
                  router.push(`/add-payment?memberId=${id}` as `/add-payment?memberId=${string}`),
              },
              {
                key: 'due',
                label: 'Collect Due',
                icon: 'wallet' as const,
                bg: 'bg-app-chip dark:bg-dark-elevated',
                color: isDark ? '#FFF' : '#1A1A1A',
                onPress: () =>
                  router.push(`/add-payment?memberId=${id}` as `/add-payment?memberId=${string}`),
              },
            ].map((action) => (
              <Pressable key={action.key} className="items-center" onPress={action.onPress}>
                <View
                  className={`h-14 w-14 items-center justify-center rounded-full ${action.bg}`}
                  style={action.key === 'wa' ? { backgroundColor: '#25D366' } : undefined}
                >
                  <Ionicons name={action.icon} size={22} color={action.color} />
                </View>
                <Text
                  className="mt-2 text-[11px] text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-4">
            <View className="flex-row gap-2">
              {TABS.map((t) => {
                const active = tab === t;
                return (
                  <Pressable
                    key={t}
                    onPress={() => setTab(t)}
                    className={`rounded-full px-4 py-2 ${
                      active ? 'bg-primary' : 'bg-app-chip dark:bg-dark-elevated'
                    }`}
                  >
                    <Text
                      className={active ? 'text-white' : 'text-app-muted dark:text-dark-muted'}
                      style={{ fontFamily: 'Poppins_500Medium' }}
                    >
                      {t}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {tab === 'Overview' ? (
            <>
              <View className="mb-4 rounded-3xl bg-white p-4 dark:bg-dark-card">
                <InfoRow
                  icon="call"
                  color="#F59E0B"
                  label={data.phone.startsWith('+') ? data.phone : `+91 ${data.phone}`}
                />
                <InfoRow
                  icon="logo-whatsapp"
                  color="#25D366"
                  label={
                    sameWa
                      ? `Linked · +91 ${data.phone}`
                      : whatsappNumber
                        ? `+91 ${whatsappNumber}`
                        : '—'
                  }
                />
                {data.gender ? <InfoRow icon="male-female" color="#3B82F6" label={data.gender} /> : null}
                {age != null ? <InfoRow icon="time" color="#F97316" label={`${age}`} /> : null}
                <InfoRow
                  icon="calendar"
                  color="#3B82F6"
                  label={formatDayMonth(data.joining_date ?? data.created_at.slice(0, 10))}
                />
                {data.batch ? <InfoRow icon="sunny" color="#F59E0B" label={data.batch} /> : null}
              </View>

              <View className="relative rounded-3xl bg-white p-4 dark:bg-dark-card">
                <Text
                  className="mb-1 text-base text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_700Bold' }}
                >
                  Current Plan
                </Text>
                <View className="flex-row items-end justify-between">
                  <Text
                    className="flex-1 text-sm text-app-muted dark:text-dark-muted"
                    style={{ fontFamily: 'Poppins_400Regular' }}
                  >
                    {planLabel(data)}
                  </Text>
                  <Text
                    className="text-xl text-app-text dark:text-white"
                    style={{ fontFamily: 'Poppins_700Bold' }}
                  >
                    {data.latest_payment ? formatINR(data.latest_payment.final_amount) : '—'}
                  </Text>
                </View>
                {due > 0 ? (
                  <View className="mt-3 self-start rounded-full bg-primary px-3 py-1.5">
                    <Text className="text-xs text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                      Balance due {formatINR(due)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </>
          ) : tab === 'Payments' ? (
            <PaymentsTab member={data} />
          ) : tab === 'Photos' ? (
            <PhotosTab member={data} />
          ) : (
            <View className="items-center rounded-3xl bg-white py-12 dark:bg-dark-card">
              <Text className="text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
                {tab} coming soon
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function InfoRow({
  icon,
  color,
  label,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
}) {
  return (
    <View className="mb-3 flex-row items-center gap-3">
      <View
        className="h-9 w-9 items-center justify-center rounded-lg"
        style={{ backgroundColor: `${color}33` }}
      >
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <Text className="flex-1 text-sm text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
        {label}
      </Text>
    </View>
  );
}
