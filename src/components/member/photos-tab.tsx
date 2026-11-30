import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  Text,
  View,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

import { BeforeAfterSlider } from '@/components/member/before-after-slider';
import { MemberAvatar } from '@/components/members/member-avatar';
import { cloudinaryLarge, cloudinaryThumb } from '@/lib/cloudinary';
import { formatDayMonth, todayIST } from '@/lib/ist';
import { monthYearLabel } from '@/lib/format';
import { pickTransformationSource } from '@/lib/image';
import {
  addTransformationPhoto,
  deleteTransformationPhoto,
  fetchMemberPhotos,
  type TransformationPhoto,
} from '@/lib/queries/photos';
import type { MemberDetail } from '@/lib/queries/member-detail';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

type Props = {
  member: MemberDetail;
};

export function PhotosTab({ member }: Props) {
  const { isDark } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const queryClient = useQueryClient();
  const [viewer, setViewer] = useState<TransformationPhoto | null>(null);
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const [takenAt, setTakenAt] = useState(todayIST());
  const [showDate, setShowDate] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data: photos = [], isLoading } = useQuery({
    queryKey: ['member-photos', member.id],
    queryFn: () => fetchMemberPhotos(member.id),
  });

  const sortedAsc = useMemo(
    () => [...photos].sort((a, b) => a.taken_at.localeCompare(b.taken_at)),
    [photos]
  );
  const before = sortedAsc[0];
  const after = sortedAsc[sortedAsc.length - 1];

  const grouped = useMemo(() => {
    const map = new Map<string, TransformationPhoto[]>();
    for (const photo of photos) {
      const key = photo.taken_at.slice(0, 7);
      const list = map.get(key) ?? [];
      list.push(photo);
      map.set(key, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [photos]);

  async function startAdd(source: 'camera' | 'gallery') {
    const uri = await pickTransformationSource(source);
    if (!uri) return;
    setTakenAt(todayIST());
    setPendingUri(uri);
  }

  async function confirmAdd() {
    if (!pendingUri) return;
    setSaving(true);
    try {
      await addTransformationPhoto({
        memberId: member.id,
        localUri: pendingUri,
        takenAt,
      });
      setPendingUri(null);
      await queryClient.invalidateQueries({ queryKey: ['member-photos', member.id] });
      showToast('Photo added');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(photo: TransformationPhoto) {
    Alert.alert('Delete photo?', 'Removes it from Cloudinary and this member.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTransformationPhoto(photo);
            setViewer(null);
            await queryClient.invalidateQueries({ queryKey: ['member-photos', member.id] });
            showToast('Photo deleted');
          } catch (e) {
            showToast(e instanceof Error ? e.message : 'Delete failed');
          }
        },
      },
    ]);
  }

  return (
    <View>
      <View className="mb-4 flex-row items-center rounded-2xl bg-white p-3 dark:bg-dark-card">
        <MemberAvatar name={member.full_name} uri={member.photo_url} size={52} />
        <View className="ml-3 flex-1">
          <Text
            className="text-base text-app-text dark:text-white"
            style={{ fontFamily: 'Poppins_600SemiBold' }}
          >
            {member.full_name}
          </Text>
          <Text
            className="mt-0.5 text-xs text-app-muted dark:text-dark-muted"
            style={{ fontFamily: 'Poppins_400Regular' }}
          >
            Member since{' '}
            {formatDayMonth(member.joining_date ?? member.created_at.slice(0, 10))} ·{' '}
            {member.status === 'active'
              ? 'Active'
              : member.status === 'expiring'
                ? 'Expiring'
                : member.status === 'expired'
                  ? 'Expired'
                  : 'No plan'}
          </Text>
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator color="#E0301E" />
      ) : (
        <>
          {photos.length >= 2 && before && after ? (
            <View className="mb-4 rounded-3xl bg-white p-3 dark:bg-dark-card">
              <View className="mb-2 flex-row items-center justify-between">
                <Text
                  className="text-base text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_700Bold' }}
                >
                  Transformation
                </Text>
                <Ionicons name="sparkles" size={16} color="#E0301E" />
              </View>
              <BeforeAfterSlider
                beforePublicId={before.cloudinary_public_id}
                afterPublicId={after.cloudinary_public_id}
                beforeTakenAt={before.taken_at}
                afterTakenAt={after.taken_at}
              />
            </View>
          ) : null}

          {grouped.length === 0 ? (
            <Text
              className="mb-4 text-center text-sm text-app-muted dark:text-dark-muted"
              style={{ fontFamily: 'Poppins_400Regular' }}
            >
              No transformation photos yet
            </Text>
          ) : (
            grouped.map(([monthKey, items]) => (
              <View key={monthKey} className="mb-4">
                <Text
                  className="mb-2 text-base text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_700Bold' }}
                >
                  {monthYearLabel(`${monthKey}-01`)}
                </Text>
                <View className="flex-row flex-wrap" style={{ gap: 8 }}>
                  {items.map((photo) => (
                    <Pressable
                      key={photo.id}
                      onPress={() => setViewer(photo)}
                      style={{ width: '31.5%' }}
                    >
                      <Image
                        source={{ uri: cloudinaryThumb(photo.cloudinary_public_id) }}
                        style={{ width: '100%', aspectRatio: 1, borderRadius: 12 }}
                        contentFit="cover"
                      />
                      <Text
                        className="mt-1 text-[10px] text-app-muted dark:text-dark-muted"
                        style={{ fontFamily: 'Poppins_400Regular' }}
                      >
                        {formatDayMonth(photo.taken_at.slice(0, 10))}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))
          )}

          <View className="mt-2 flex-row justify-end gap-2">
            <Pressable
              className="flex-row items-center gap-2 rounded-full bg-app-chip px-4 py-3 dark:bg-dark-elevated"
              onPress={() => void startAdd('gallery')}
            >
              <Ionicons name="images" size={16} color={isDark ? '#FFF' : '#1A1A1A'} />
              <Text className="text-sm text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                Gallery
              </Text>
            </Pressable>
            <Pressable
              className="flex-row items-center gap-2 rounded-full bg-primary px-4 py-3"
              onPress={() => void startAdd('camera')}
            >
              <Ionicons name="camera" size={16} color="#FFF" />
              <Text className="text-sm text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                + Add Photo
              </Text>
            </Pressable>
          </View>
        </>
      )}

      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <View className="flex-1 bg-black/95">
          <View className="flex-row items-center justify-between px-4 pb-2 pt-14">
            <Pressable onPress={() => setViewer(null)} className="h-10 w-10 items-center justify-center">
              <Ionicons name="close" size={24} color="#FFF" />
            </Pressable>
            <Pressable
              onPress={() => viewer && confirmDelete(viewer)}
              className="h-10 w-10 items-center justify-center"
            >
              <Ionicons name="trash" size={22} color="#E0301E" />
            </Pressable>
          </View>
          {viewer ? (
            <Image
              source={{ uri: cloudinaryLarge(viewer.cloudinary_public_id) }}
              style={{ flex: 1, marginHorizontal: 12, marginBottom: 40 }}
              contentFit="contain"
            />
          ) : null}
        </View>
      </Modal>

      <Modal visible={!!pendingUri} transparent animationType="slide" onRequestClose={() => setPendingUri(null)}>
        <View className="flex-1 justify-end bg-black/60">
          <View className="rounded-t-3xl bg-white px-5 pb-8 pt-4 dark:bg-dark-card">
            <Text className="mb-3 text-lg text-app-text dark:text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
              Confirm photo
            </Text>
            {pendingUri ? (
              <Image
                source={{ uri: pendingUri }}
                style={{ width: '100%', height: 220, borderRadius: 16, marginBottom: 12 }}
                contentFit="cover"
              />
            ) : null}
            <Text className="mb-2 text-sm text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_500Medium' }}>
              Taken on
            </Text>
            <Pressable
              className="mb-4 flex-row items-center justify-between rounded-2xl bg-app-chip px-4 py-3 dark:bg-dark-elevated"
              onPress={() => setShowDate(true)}
            >
              <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                {formatDayMonth(takenAt)}
              </Text>
              <Ionicons name="calendar" size={18} color="#9CA3AF" />
            </Pressable>
            {showDate ? (
              <DateTimePicker
                value={new Date(`${takenAt}T00:00:00`)}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(_, date) => {
                  setShowDate(Platform.OS === 'ios');
                  if (date) setTakenAt(date.toISOString().slice(0, 10));
                }}
              />
            ) : null}
            <View className="flex-row gap-2">
              <Pressable
                className="flex-1 items-center rounded-full bg-app-chip py-3.5 dark:bg-dark-elevated"
                onPress={() => setPendingUri(null)}
              >
                <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                className="flex-1 items-center rounded-full bg-primary py-3.5"
                onPress={confirmAdd}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text className="text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                    Upload
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
