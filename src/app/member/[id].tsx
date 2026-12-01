import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PaymentsTab } from '@/components/member/payments-tab';
import { PhotosTab } from '@/components/member/photos-tab';
import { ProfilePhotoViewer } from '@/components/member/profile-photo-viewer';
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

function avatarStoragePath(photoUrl: string): string | null {
  const marker = '/member-avatars/';
  const idx = photoUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(photoUrl.slice(idx + marker.length).split('?')[0]);
}

const TABS = ['Overview', 'Payments', 'Photos', 'History'] as const;

function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, '');
  if (phone.trim().startsWith('+')) return phone.trim();
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return phone;
}

export default function MemberProfileScreen() {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const initialTab = TABS.includes(tabParam as (typeof TABS)[number])
    ? (tabParam as (typeof TABS)[number])
    : 'Overview';
  const [tab, setTab] = useState<(typeof TABS)[number]>(initialTab);
  const [uploading, setUploading] = useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);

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

  const [refreshing, setRefreshing] = useState(false);

  const refreshAll = useCallback(
    async (showSpinner = false) => {
      if (!id) return;
      if (showSpinner) setRefreshing(true);
      try {
        await Promise.all([
          refetch(),
          queryClient.refetchQueries({ queryKey: ['member-payments', id] }),
          queryClient.refetchQueries({ queryKey: ['member-photos', id] }),
        ]);
      } finally {
        if (showSpinner) setRefreshing(false);
      }
    },
    [id, queryClient, refetch]
  );

  useFocusEffect(
    useCallback(() => {
      void refreshAll(false);
    }, [refreshAll])
  );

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
      showToast('Photo updated');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Photo update failed');
    } finally {
      setUploading(false);
    }
  }

  async function removePhoto() {
    if (!id || !data?.photo_url) return;
    setUploading(true);
    try {
      const storagePath = avatarStoragePath(data.photo_url);
      if (storagePath) {
        await supabase.storage.from('member-avatars').remove([storagePath]);
      }
      const { error: updErr } = await supabase
        .from('members')
        .update({ photo_url: null })
        .eq('id', id);
      if (updErr) throw updErr;
      await queryClient.invalidateQueries({ queryKey: ['member-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      showToast('Photo removed');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not remove photo');
    } finally {
      setUploading(false);
    }
  }

  function confirmRemovePhoto() {
    Alert.alert('Remove photo?', 'This will delete the profile picture.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => void removePhoto(),
      },
    ]);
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
    if (data.status === 'expired') return colors.primary;
    return '#9CA3AF';
  }

  const whatsappNumber = data?.whatsapp || data?.phone || '';
  const sameWa =
    !!data?.whatsapp &&
    data.whatsapp.replace(/\D/g, '') === data.phone.replace(/\D/g, '');
  const age = data?.dob ? ageFromDob(data.dob, todayIST()) : null;
  const due = Number(data?.latest_payment?.due_amount ?? 0);
  const genderIcon =
    data?.gender?.toLowerCase() === 'female'
      ? ('female' as const)
      : data?.gender?.toLowerCase() === 'male'
        ? ('male' as const)
        : ('male-female' as const);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingBottom: 8,
          paddingTop: 4,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 20,
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 18, color: colors.text }}>
          Member
        </Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            style={{
              height: 40,
              width: 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 20,
              backgroundColor: colors.elevated,
            }}
            onPress={() =>
              router.push(`/edit-member?id=${id}` as `/edit-member?id=${string}`)
            }
          >
            <Ionicons name="create-outline" size={18} color={colors.text} />
          </Pressable>
          <Pressable
            style={{
              height: 40,
              width: 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 20,
              backgroundColor: colors.elevated,
            }}
            onPress={() => showToast('Coming soon')}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {isLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error || !data ? (
        <Pressable
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}
          onPress={() => refetch()}
        >
          <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.primary }}>
            Couldn’t load member. Tap to retry.
          </Text>
        </Pressable>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 16 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void refreshAll(true)}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          {/* Avatar + name + status */}
          <View style={{ alignItems: 'center', paddingTop: 8, marginBottom: 16 }}>
            <Pressable
              onPress={() => setPhotoViewerOpen(true)}
              style={{
                marginBottom: 12,
                shadowColor: colors.primary,
                shadowOpacity: 0.5,
                shadowRadius: 18,
                shadowOffset: { width: 0, height: 0 },
                elevation: 8,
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
                    borderColor: colors.primary,
                  }}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={{
                    height: 120,
                    width: 120,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 60,
                    backgroundColor: colors.elevated,
                    borderWidth: 3,
                    borderColor: colors.primary,
                  }}
                >
                  <Ionicons name="person" size={48} color={colors.muted} />
                </View>
              )}
              <Pressable
                style={{
                  position: 'absolute',
                  bottom: 4,
                  right: 4,
                  height: 32,
                  width: 32,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 16,
                  backgroundColor: colors.primary,
                }}
                onPress={(e) => {
                  e.stopPropagation?.();
                  setPhotoViewerOpen(true);
                }}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Ionicons name="camera" size={14} color="#FFF" />
                )}
              </Pressable>
            </Pressable>

            <ProfilePhotoViewer
              visible={photoViewerOpen}
              uri={data.photo_url}
              busy={uploading}
              onClose={() => setPhotoViewerOpen(false)}
              onReplace={(source) => void changePhoto(source)}
              onRemove={confirmRemovePhoto}
            />

            <Text
              style={{
                fontFamily: 'Poppins_700Bold',
                fontSize: 24,
                color: colors.text,
                textAlign: 'center',
              }}
            >
              {data.full_name}
            </Text>
            <View
              style={{
                marginTop: 8,
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 6,
                backgroundColor: `${statusColor()}22`,
              }}
            >
              <Text
                style={{ fontFamily: 'Poppins_600SemiBold', color: statusColor(), fontSize: 12 }}
              >
                {statusPillText()}
              </Text>
            </View>
          </View>

          {/* Quick actions */}
          <View
            style={{
              marginBottom: 20,
              flexDirection: 'row',
              justifyContent: 'space-between',
              paddingHorizontal: 8,
            }}
          >
            {(
              [
                {
                  key: 'call',
                  label: 'Call',
                  icon: 'call' as const,
                  bg: colors.elevated,
                  color: colors.text,
                  onPress: () => openCall(data.phone),
                },
                {
                  key: 'wa',
                  label: 'WhatsApp',
                  icon: 'logo-whatsapp' as const,
                  bg: '#25D366',
                  color: '#FFFFFF',
                  onPress: () => openWhatsApp(whatsappNumber),
                },
                {
                  key: 'renew',
                  label: 'Renew',
                  icon: 'refresh' as const,
                  bg: colors.primary,
                  color: '#FFFFFF',
                  onPress: () =>
                    router.push(
                      `/add-payment?memberId=${id}` as `/add-payment?memberId=${string}`
                    ),
                },
                {
                  key: 'due',
                  label: 'Collect Due',
                  icon: 'wallet' as const,
                  bg: colors.elevated,
                  color: colors.text,
                  onPress: () =>
                    router.push(
                      `/add-payment?memberId=${id}` as `/add-payment?memberId=${string}`
                    ),
                },
              ] as const
            ).map((action) => (
              <Pressable key={action.key} style={{ alignItems: 'center', width: 72 }} onPress={action.onPress}>
                <View
                  style={{
                    height: 56,
                    width: 56,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 28,
                    backgroundColor: action.bg,
                  }}
                >
                  <Ionicons name={action.icon} size={22} color={action.color} />
                </View>
                <Text
                  style={{
                    marginTop: 8,
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 11,
                    color: colors.text,
                    textAlign: 'center',
                  }}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 16 }}
            contentContainerStyle={{ gap: 8 }}
          >
            {TABS.map((t) => {
              const active = tab === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setTab(t)}
                  style={{
                    borderRadius: 999,
                    paddingHorizontal: 16,
                    paddingVertical: 8,
                    backgroundColor: active ? colors.primary : colors.elevated,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Poppins_500Medium',
                      fontSize: 13,
                      color: active ? '#FFFFFF' : colors.muted,
                    }}
                  >
                    {t}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {tab === 'Overview' ? (
            <>
              {/* Details card — label + value like mockup */}
              <View
                style={{
                  marginBottom: 16,
                  borderRadius: 24,
                  backgroundColor: colors.card,
                  paddingHorizontal: 16,
                  paddingVertical: 14,
                }}
              >
                <DetailRow
                  icon="call"
                  color="#F59E0B"
                  title="Phone"
                  value={formatPhone(data.phone)}
                  colors={colors}
                />
                <DetailRow
                  icon="logo-whatsapp"
                  color="#25D366"
                  title="WhatsApp"
                  value={
                    sameWa
                      ? `Linked · ${formatPhone(data.phone)}`
                      : whatsappNumber
                        ? formatPhone(whatsappNumber)
                        : '—'
                  }
                  colors={colors}
                />
                <DetailRow
                  icon={genderIcon}
                  color="#3B82F6"
                  title="Gender"
                  value={data.gender ? data.gender : '—'}
                  colors={colors}
                />
                <DetailRow
                  icon="time"
                  color="#F97316"
                  title="Age"
                  value={age != null ? String(age) : '—'}
                  colors={colors}
                />
                <DetailRow
                  icon="calendar"
                  color="#3B82F6"
                  title="Joining date"
                  value={formatDayMonth(data.joining_date ?? data.created_at.slice(0, 10))}
                  colors={colors}
                />
                <DetailRow
                  icon="sunny"
                  color="#F59E0B"
                  title="Batch"
                  value={data.batch || '—'}
                  colors={colors}
                  last
                />
              </View>

              {/* Current Plan card */}
              <View
                style={{
                  borderRadius: 24,
                  backgroundColor: colors.card,
                  paddingHorizontal: 16,
                  paddingTop: 16,
                  paddingBottom: due > 0 ? 14 : 16,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Poppins_700Bold',
                    fontSize: 16,
                    color: colors.text,
                    marginBottom: 6,
                  }}
                >
                  Current Plan
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'flex-end',
                    justifyContent: 'space-between',
                  }}
                >
                  <Text
                    style={{
                      flex: 1,
                      fontFamily: 'Poppins_400Regular',
                      fontSize: 13,
                      color: colors.muted,
                      paddingRight: 12,
                    }}
                  >
                    {planLabel(data)}
                  </Text>
                  <Text
                    style={{
                      fontFamily: 'Poppins_700Bold',
                      fontSize: 22,
                      color: colors.text,
                    }}
                  >
                    {data.latest_payment ? formatINR(data.latest_payment.final_amount) : '—'}
                  </Text>
                </View>
                {due > 0 ? (
                  <View style={{ marginTop: 14, alignItems: 'center' }}>
                    <View
                      style={{
                        borderRadius: 999,
                        backgroundColor: colors.primary,
                        paddingHorizontal: 14,
                        paddingVertical: 7,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'Poppins_600SemiBold',
                          fontSize: 12,
                          color: '#FFFFFF',
                        }}
                      >
                        Balance due {formatINR(due)}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </>
          ) : tab === 'Payments' ? (
            <PaymentsTab member={data} />
          ) : tab === 'Photos' ? (
            <PhotosTab member={data} />
          ) : (
            <View
              style={{
                alignItems: 'center',
                borderRadius: 24,
                backgroundColor: colors.card,
                paddingVertical: 48,
              }}
            >
              <Text style={{ fontFamily: 'Poppins_400Regular', color: colors.muted }}>
                {tab} coming soon
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function DetailRow({
  icon,
  color,
  title,
  value,
  colors,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  title: string;
  value: string;
  colors: ReturnType<typeof useAppTheme>['colors'];
  last?: boolean;
}) {
  return (
    <View
      style={{
        marginBottom: last ? 0 : 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <View
        style={{
          height: 36,
          width: 36,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 10,
          backgroundColor: `${color}26`,
        }}
      >
        <Ionicons name={icon} size={16} color={color} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
        <Text
          style={{
            width: 100,
            fontFamily: 'Poppins_500Medium',
            fontSize: 13,
            color: colors.muted,
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            flex: 1,
            fontFamily: 'Poppins_500Medium',
            fontSize: 13,
            color: colors.text,
          }}
          numberOfLines={1}
        >
          {value}
        </Text>
      </View>
    </View>
  );
}
