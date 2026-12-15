import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
const HEADER_BTN_SHADOW = {
  shadowColor: '#000',
  shadowOpacity: 0.1,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 2 },
  elevation: 3,
} as const;

const ACTION_SHADOW = {
  shadowColor: '#000',
  shadowOpacity: 0.18,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 4 },
  elevation: 4,
} as const;

import { SquareCameraModal } from '@/components/add-member/square-camera-modal';
import { PaymentsTab } from '@/components/member/payments-tab';
import { PhotosTab } from '@/components/member/photos-tab';
import { ProfilePhotoViewer } from '@/components/member/profile-photo-viewer';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { MemberProfileSkeleton } from '@/components/ui/skeleton';
import { UploadProgressDialog } from '@/components/ui/upload-progress-dialog';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { ageFromDob } from '@/lib/add-days';
import { UploadAbortedError } from '@/lib/cloudinary';
import { openCall } from '@/lib/contact';
import { formatINR } from '@/lib/format';
import { calendarDateFromTimestamp, formatDayMonth, todayIST } from '@/lib/ist';
import { pickFromGallery } from '@/lib/image';
import { planLabel, signedUpLabel } from '@/lib/member-status';
import { deleteMemberCompletely } from '@/lib/queries/delete-member';
import { fetchMemberDetail } from '@/lib/queries/member-detail';
import { setMembershipPaused } from '@/lib/queries/member-membership-pause';
import { setMemberRemindersPaused } from '@/lib/queries/member-reminders';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';
import { uploadMemberAvatar } from '@/lib/upload-avatar';
import { openMemberWhatsApp } from '@/lib/whatsapp-member-message';
import { useUiStore } from '@/store/ui-store';

function avatarStoragePath(photoUrl: string): string | null {
  const marker = '/member-avatars/';
  const idx = photoUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(photoUrl.slice(idx + marker.length).split('?')[0]);
}

const TABS = ['Overview', 'Payments', 'Photos'] as const;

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
  const [cameraOpen, setCameraOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [localPreviewUri, setLocalPreviewUri] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingReminders, setTogglingReminders] = useState(false);
  const [togglingMembershipPause, setTogglingMembershipPause] = useState(false);
  const uploadProgress = useUploadProgress();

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

  async function uploadAvatar(uri: string) {
    if (!id) return;
    setLocalPreviewUri(uri);
    setUploading(true);
    uploadProgress.begin({ subtitle: 'Uploading profile photo' });
    try {
      const publicUrl = await uploadMemberAvatar(id, uri, uploadProgress.uploadOptionsFor(0));
      const { error: updErr } = await supabase
        .from('members')
        .update({ photo_url: publicUrl })
        .eq('id', id);
      if (updErr) throw updErr;
      await queryClient.invalidateQueries({ queryKey: ['member-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      showToast('Photo updated');
      setLocalPreviewUri(null);
    } catch (e) {
      setLocalPreviewUri(null);
      if (e instanceof UploadAbortedError) showToast('Upload cancelled');
      else showToast(e instanceof Error ? e.message : 'Photo update failed');
    } finally {
      setUploading(false);
      uploadProgress.end();
    }
  }

  async function changePhoto(source: 'camera' | 'gallery') {
    if (!id) return;
    if (source === 'camera') {
      setCameraOpen(true);
      return;
    }
    const uri = await pickFromGallery();
    if (!uri) return;
    await uploadAvatar(uri);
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
      setLocalPreviewUri(null);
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

  async function toggleRemindersPaused() {
    if (!id || !data || togglingReminders) return;
    if (data.membership_paused && data.reminders_paused) {
      showToast('Reminders stay muted while membership is paused');
      return;
    }
    const next = !data.reminders_paused;
    setTogglingReminders(true);
    try {
      await setMemberRemindersPaused(id, next);
      await queryClient.invalidateQueries({ queryKey: ['member-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      showToast(
        next
          ? `Reminders paused for ${data.full_name}`
          : `Reminders resumed for ${data.full_name}`
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not update reminders');
    } finally {
      setTogglingReminders(false);
    }
  }

  async function toggleMembershipPaused() {
    if (!id || !data || togglingMembershipPause) return;
    const next = !data.membership_paused;
    setTogglingMembershipPause(true);
    try {
      await setMembershipPaused(id, next);
      await queryClient.invalidateQueries({ queryKey: ['member-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      await queryClient.invalidateQueries({ queryKey: ['member-payments', id] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      showToast(
        next
          ? `Membership paused — reminders muted for ${data.full_name}`
          : `Membership resumed — reminders on for ${data.full_name}`
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not update membership pause');
    } finally {
      setTogglingMembershipPause(false);
    }
  }

  function confirmDeleteMember() {
    if (!id || !data || deleting) return;
    const name = data.full_name;
    Alert.alert(
      `Delete ${name}?`,
      'This permanently removes the member and ALL their associated data: payment history, transformation photos (including images from Cloudinary), and any notifications tied to them. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => void runDeleteMember(),
        },
      ]
    );
  }

  async function runDeleteMember() {
    if (!id || deleting) return;
    setDeleting(true);
    try {
      await deleteMemberCompletely(id);
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      await queryClient.invalidateQueries({ queryKey: ['payments-recent'] });
      await queryClient.invalidateQueries({ queryKey: ['member-detail', id] });
      showToast('Member deleted');
      router.replace('/(tabs)/members');
    } catch (e) {
      Alert.alert(
        'Couldn’t delete member',
        e instanceof Error ? e.message : 'Something went wrong. The member was not fully deleted.'
      );
    } finally {
      setDeleting(false);
    }
  }

  function pickProfilePhoto() {
    Alert.alert(data?.photo_url ? 'Change photo' : 'Add profile photo', 'Choose a source', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Gallery',
        onPress: () => void changePhoto('gallery'),
      },
      {
        text: 'Camera',
        onPress: () => void changePhoto('camera'),
      },
    ]);
  }

  function statusPillText() {
    if (!data) return '';
    if (data.status === 'paused') {
      if (data.membership_pause_started_at) {
        return `Paused · since ${formatDayMonth(data.membership_pause_started_at)}`;
      }
      return 'Paused';
    }
    if (data.status === 'new') {
      const joined = formatDayMonth(
        data.joining_date ?? calendarDateFromTimestamp(data.created_at)
      );
      // Short day+month only, e.g. "5 Dec"
      const shortJoined = joined.replace(/\s+\d{4}$/, '');
      return `New · joined on ${shortJoined}`;
    }
    if (data.status === 'active' && data.end_date) {
      return `Active · till ${formatDayMonth(data.end_date)}`;
    }
    if (data.status === 'expiring') {
      if (data.days_to_expiry === 0) return 'Expiring · today';
      return `Expiring · in ${data.days_to_expiry} day${data.days_to_expiry === 1 ? '' : 's'}`;
    }
    if (data.status === 'expired') {
      if (data.end_date) return `Expired · ${formatDayMonth(data.end_date)}`;
      return 'Expired';
    }
    return 'No plan';
  }

  function statusSolidColor() {
    if (!data) return colors.muted;
    if (data.status === 'paused') return '#7C6FDC';
    if (data.status === 'new') return colors.statusNew;
    if (data.status === 'active') return colors.statusActive;
    if (data.status === 'expiring') return colors.statusExpiring;
    if (data.status === 'expired') return colors.statusExpired;
    return colors.muted;
  }

  const whatsappNumber = data?.whatsapp || data?.phone || '';
  const age = data?.dob ? ageFromDob(data.dob, todayIST()) : null;
  const genderIcon =
    data?.gender?.toLowerCase() === 'female'
      ? ('gender-female' as const)
      : data?.gender?.toLowerCase() === 'male'
        ? ('gender-male' as const)
        : ('gender-male-female' as const);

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
          zIndex: menuOpen ? 30 : 1,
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
            backgroundColor: '#FFFFFF',
            ...HEADER_BTN_SHADOW,
          }}
        >
          <Ionicons name="arrow-back" size={20} color="#111827" />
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
              backgroundColor: '#FFFFFF',
              ...HEADER_BTN_SHADOW,
            }}
            onPress={() =>
              router.push(`/edit-member?id=${id}` as `/edit-member?id=${string}`)
            }
          >
            <Ionicons name="create-outline" size={18} color="#111827" />
          </Pressable>
          <View>
            <Pressable
              style={{
                height: 40,
                width: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 20,
                backgroundColor: '#FFFFFF',
                ...HEADER_BTN_SHADOW,
              }}
              onPress={() => setMenuOpen((v) => !v)}
            >
              <Ionicons name="ellipsis-horizontal" size={18} color="#111827" />
            </Pressable>
            {menuOpen ? (
              <View
                style={{
                  position: 'absolute',
                  top: 46,
                  right: 0,
                  minWidth: 220,
                  borderRadius: 14,
                  backgroundColor: colors.card,
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: colors.border,
                  elevation: 8,
                  shadowColor: '#000',
                  shadowOpacity: 0.15,
                  shadowRadius: 12,
                  shadowOffset: { width: 0, height: 4 },
                  zIndex: 20,
                }}
              >
                <MenuItem
                  icon={data?.membership_paused ? 'play-circle-outline' : 'pause-circle-outline'}
                  label={data?.membership_paused ? 'Resume membership' : 'Pause membership'}
                  colors={colors}
                  disabled={togglingMembershipPause || !data}
                  onPress={() => {
                    setMenuOpen(false);
                    void toggleMembershipPaused();
                  }}
                />
                <MenuItem
                  icon={data?.reminders_paused ? 'notifications-outline' : 'notifications-off-outline'}
                  label={
                    data?.membership_paused
                      ? 'Reminders muted (paused)'
                      : data?.reminders_paused
                        ? 'Resume reminders'
                        : 'Pause reminders'
                  }
                  colors={colors}
                  disabled={togglingReminders || !data || !!data?.membership_paused}
                  onPress={() => {
                    setMenuOpen(false);
                    void toggleRemindersPaused();
                  }}
                />
                <MenuItem
                  icon="trash-outline"
                  label="Delete member"
                  colors={colors}
                  danger
                  disabled={deleting || !data}
                  onPress={() => {
                    setMenuOpen(false);
                    confirmDeleteMember();
                  }}
                />
              </View>
            ) : null}
          </View>
        </View>
      </View>

      {menuOpen ? (
        <Pressable
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10 }}
          onPress={() => setMenuOpen(false)}
        />
      ) : null}

      {isLoading ? (
        <MemberProfileSkeleton />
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
            <View
              style={{
                marginBottom: 12,
                width: 120,
                height: 120,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Pressable
                onPress={() => {
                  if (localPreviewUri || data.photo_url) setPhotoViewerOpen(true);
                  else pickProfilePhoto();
                }}
              >
                {localPreviewUri || data.photo_url ? (
                  <Image
                    source={{ uri: localPreviewUri ?? data.photo_url! }}
                    style={{
                      width: 120,
                      height: 120,
                      borderRadius: 60,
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
                    ...ACTION_SHADOW,
                  }}
                  onPress={(e) => {
                    e.stopPropagation?.();
                    pickProfilePhoto();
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
            </View>

            <ProfilePhotoViewer
              visible={photoViewerOpen}
              uri={localPreviewUri ?? data.photo_url}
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
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              {data.membership_paused ? (
                <Ionicons
                  name="pause-circle-outline"
                  size={16}
                  color="#7C6FDC"
                  accessibilityLabel="Membership paused"
                />
              ) : data.reminders_paused ? (
                <Ionicons
                  name="notifications-off-outline"
                  size={16}
                  color={colors.muted}
                  accessibilityLabel="Reminders paused"
                />
              ) : null}
              {data.status === 'active' ? (
                <LinearGradient
                  colors={['#2FA866', '#5CBF73']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{
                    borderRadius: 999,
                    paddingHorizontal: 18,
                    paddingVertical: 3,
                    minWidth: 72,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Poppins_700Bold',
                      color: '#FFFFFF',
                      fontSize: 11,
                      letterSpacing: 0.3,
                    }}
                  >
                    {statusPillText()}
                  </Text>
                </LinearGradient>
              ) : (
                <View
                  style={{
                    borderRadius: 999,
                    paddingHorizontal: 18,
                    paddingVertical: 3,
                    minWidth: 72,
                    alignItems: 'center',
                    backgroundColor: statusSolidColor(),
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Poppins_700Bold',
                      color: '#FFFFFF',
                      fontSize: 11,
                      letterSpacing: 0.3,
                    }}
                  >
                    {statusPillText()}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* Quick actions */}
          <View
            style={{
              marginBottom: 20,
              flexDirection: 'row',
              gap: 10,
            }}
          >
            {(
              [
                {
                  key: 'call',
                  label: 'Call',
                  icon: 'call' as const,
                  color: colors.primary,
                  onPress: () => openCall(data.phone),
                },
                {
                  key: 'wa',
                  label: 'WhatsApp',
                  icon: 'logo-whatsapp' as const,
                  color: '#25D366',
                  onPress: () =>
                    void openMemberWhatsApp({
                      ...data,
                      phone: whatsappNumber || data.phone,
                    }).catch(() => showToast('Couldn’t open WhatsApp')),
                },
                {
                  key: 'payment',
                  label: 'Renew',
                  icon: 'sync' as const,
                  color: colors.primary,
                  onPress: () =>
                    router.push(
                      `/add-payment?memberId=${id}` as `/add-payment?memberId=${string}`
                    ),
                },
              ] as const
            ).map((action) => (
              <PressableHighlight
                key={action.key}
                onPress={action.onPress}
                radius={16}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 14,
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Ionicons name={action.icon} size={24} color={action.color} />
                <Text
                  style={{
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 12,
                    color: colors.text,
                    textAlign: 'center',
                  }}
                >
                  {action.label}
                </Text>
              </PressableHighlight>
            ))}
          </View>

          {/* Tabs — equal width, no scroll */}
          <View
            style={{
              marginBottom: 16,
              flexDirection: 'row',
              gap: 8,
            }}
          >
            {TABS.map((t) => {
              const active = tab === t;
              return (
                <PressableHighlight
                  key={t}
                  onPress={() => setTab(t)}
                  radius={999}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 10,
                    backgroundColor: active ? colors.primary : colors.elevated,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Poppins_600SemiBold',
                      fontSize: 13,
                      color: active ? '#FFFFFF' : colors.muted,
                    }}
                    numberOfLines={1}
                  >
                    {t}
                  </Text>
                </PressableHighlight>
              );
            })}
          </View>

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
                  icon={<Ionicons name="call" size={18} color={colors.text} />}
                  title="Phone"
                  value={formatPhone(data.phone)}
                  colors={colors}
                />
                <DetailRow
                  icon={<Ionicons name="logo-whatsapp" size={18} color={colors.text} />}
                  title="WhatsApp"
                  value={whatsappNumber ? formatPhone(whatsappNumber) : '—'}
                  colors={colors}
                />
                <DetailRow
                  icon={
                    <MaterialCommunityIcons name={genderIcon} size={18} color={colors.text} />
                  }
                  title="Gender"
                  value={data.gender ? data.gender : '—'}
                  colors={colors}
                />
                <DetailRow
                  icon={
                    <MaterialCommunityIcons name="calendar-month" size={18} color={colors.text} />
                  }
                  title="Date of birth"
                  value={
                    data.dob
                      ? `${formatDayMonth(data.dob)}${age != null ? ` · ${age} yrs` : ''}`
                      : '—'
                  }
                  colors={colors}
                />
                <DetailRow
                  icon={
                    <MaterialCommunityIcons name="calendar-plus" size={18} color={colors.text} />
                  }
                  title="Joining date"
                  value={formatDayMonth(
                    data.joining_date ?? calendarDateFromTimestamp(data.created_at)
                  )}
                  colors={colors}
                />
                <DetailRow
                  icon={
                    <MaterialCommunityIcons name="account-group" size={18} color={colors.text} />
                  }
                  title="Batch"
                  value={data.batch || '—'}
                  colors={colors}
                  last
                />
              </View>

              {/* Current membership card */}
              <View
                style={{
                  borderRadius: 24,
                  backgroundColor: colors.card,
                  paddingHorizontal: 16,
                  paddingVertical: 16,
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
                  Current Membership
                </Text>
                {data.payment_count === 0 && signedUpLabel(data) ? (
                  <Text
                    style={{
                      fontFamily: 'Poppins_500Medium',
                      fontSize: 13,
                      color: colors.text,
                      marginBottom: 8,
                    }}
                  >
                    Signed up for: {signedUpLabel(data)}
                  </Text>
                ) : null}
                {data.start_date && data.end_date ? (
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
                      {`${formatDayMonth(data.start_date)} → ${formatDayMonth(data.end_date)}`}
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Poppins_700Bold',
                        fontSize: 22,
                        color: colors.text,
                      }}
                    >
                      {data.latest_payment
                        ? formatINR(data.latest_payment.amount_paid)
                        : '—'}
                    </Text>
                  </View>
                ) : (
                  <View style={{ alignItems: 'center', marginTop: 8 }}>
                    <View
                      style={{
                        borderRadius: 999,
                        paddingHorizontal: 14,
                        paddingVertical: 7,
                        backgroundColor:
                          data.status === 'new' || data.payment_count === 0
                            ? colors.primary
                            : statusSolidColor(),
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: 'Poppins_700Bold',
                          fontSize: 12,
                          color: '#FFFFFF',
                        }}
                      >
                        {data.status === 'new'
                          ? 'Awaiting first payment'
                          : data.payment_count === 0
                            ? 'No payment recorded'
                            : planLabel(data)}
                      </Text>
                    </View>
                  </View>
                )}
              </View>
            </>
          ) : tab === 'Payments' ? (
            <PaymentsTab member={data} />
          ) : (
            <PhotosTab member={data} />
          )}
        </ScrollView>
      )}

      <SquareCameraModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCaptured={(uri) => {
          setCameraOpen(false);
          void uploadAvatar(uri);
        }}
      />

      <UploadProgressDialog
        progress={uploadProgress.progress}
        onCancel={uploadProgress.cancel}
      />
    </SafeAreaView>
  );
}

function DetailRow({
  icon,
  title,
  value,
  colors,
  last,
}: {
  icon: ReactNode;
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
      <View style={{ width: 22, alignItems: 'center', justifyContent: 'center' }}>{icon}</View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
        <Text
          style={{
            width: 110,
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

function MenuItem({
  icon,
  label,
  onPress,
  colors,
  danger,
  disabled,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
  danger?: boolean;
  disabled?: boolean;
}) {
  const tint = danger ? '#EF4444' : colors.text;
  return (
    <PressableHighlight
      onPress={onPress}
      disabled={disabled}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Ionicons name={icon} size={18} color={tint} />
      <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 14, color: tint }}>{label}</Text>
    </PressableHighlight>
  );
}

