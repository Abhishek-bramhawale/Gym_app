import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, Modal, Platform, ScrollView, Text, View, Pressable } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BeforeAfterSlider } from '@/components/member/before-after-slider';
import {
  EMPTY_UPLOAD_PROGRESS,
  UploadProgressDialog,
  type UploadProgressInfo,
} from '@/components/ui/upload-progress-dialog';
import { ZoomableImage } from '@/components/member/zoomable-image';
import { MemberAvatar } from '@/components/members/member-avatar';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { cloudinaryLarge, cloudinaryThumb, UploadAbortedError } from '@/lib/cloudinary';
import { calendarDateFromTimestamp, formatDayMonth, todayIST, toISODateLocal } from '@/lib/ist';
import { monthYearLabel } from '@/lib/format';
import {
  captureTransformationPhoto,
  pickTransformationGallery,
} from '@/lib/image';
import {
  addTransformationPhoto,
  deleteTransformationPhoto,
  fetchMemberPhotos,
  type TransformationPhoto,
} from '@/lib/queries/photos';
import type { MemberDetail } from '@/lib/queries/member-detail';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const VIEWER_IMAGE_H = SCREEN_H * 0.78;

type Props = {
  member: MemberDetail;
};

export function PhotosTab({ member }: Props) {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const showToast = useUiStore((s) => s.showToast);
  const queryClient = useQueryClient();
  const abortRef = useRef<AbortController | null>(null);
  const savingRef = useRef(false);
  const [viewer, setViewer] = useState<TransformationPhoto | null>(null);
  const [showZoomHint, setShowZoomHint] = useState(true);
  const [pendingUris, setPendingUris] = useState<string[]>([]);
  const [takenAt, setTakenAt] = useState(todayIST());
  const [showDate, setShowDate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadUi, setUploadUi] = useState<UploadProgressInfo>(EMPTY_UPLOAD_PROGRESS);

  useEffect(() => {
    if (!viewer) {
      setShowZoomHint(true);
      return;
    }
    setShowZoomHint(true);
    const t = setTimeout(() => setShowZoomHint(false), 4000);
    return () => clearTimeout(t);
  }, [viewer]);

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

  // Same visual order as the grid (newest month first)
  const galleryPhotos = useMemo(
    () => grouped.flatMap(([, items]) => items),
    [grouped]
  );

  const viewerIndex = viewer
    ? Math.max(
        0,
        galleryPhotos.findIndex((p) => p.id === viewer.id)
      )
    : 0;

  const galleryItems = useMemo(
    () =>
      galleryPhotos.map((p) => ({
        id: p.id,
        uri: cloudinaryLarge(p.cloudinary_public_id),
      })),
    [galleryPhotos]
  );

  function onViewerIndexChange(nextIndex: number) {
    const next = galleryPhotos[nextIndex];
    if (next) setViewer(next);
  }

  async function startAdd(source: 'camera' | 'gallery') {
    if (source === 'gallery') {
      const uris = await pickTransformationGallery();
      if (!uris.length) return;
      setTakenAt(todayIST());
      setPendingUris(uris);
      return;
    }

    const uri = await captureTransformationPhoto();
    if (!uri) return;
    setTakenAt(todayIST());
    setPendingUris([uri]);
  }

  function removePending(uri: string) {
    setPendingUris((prev) => prev.filter((u) => u !== uri));
  }

  function cancelUpload() {
    abortRef.current?.abort();
  }

  async function confirmAdd() {
    if (!pendingUris.length || saving || savingRef.current) return;

    const uris = [...pendingUris];
    const date = takenAt;
    setPendingUris([]);
    savingRef.current = true;
    setSaving(true);

    const controller = new AbortController();
    abortRef.current = controller;

    setUploadUi({
      ...EMPTY_UPLOAD_PROGRESS,
      visible: true,
      current: 1,
      total: uris.length,
      subtitle: 'Sending photo to Cloudinary',
    });

    let uploaded = 0;
    let sessionBytes = 0;
    const sessionStart = Date.now();
    let lastTickLoaded = 0;
    let lastTickAt = sessionStart;

    try {
      for (let i = 0; i < uris.length; i++) {
        if (controller.signal.aborted) throw new UploadAbortedError();

        let fileLastLoaded = 0;

        await addTransformationPhoto({
          memberId: member.id,
          localUri: uris[i],
          takenAt: date,
          upload: {
            signal: controller.signal,
            onProgress: ({ loaded, total }) => {
              const delta = Math.max(0, loaded - fileLastLoaded);
              fileLastLoaded = loaded;
              sessionBytes += delta;

              const now = Date.now();
              const dt = Math.max(0.05, (now - lastTickAt) / 1000);
              const instant = Math.max(0, (sessionBytes - lastTickLoaded) / dt);
              const elapsed = Math.max(0.2, (now - sessionStart) / 1000);
              const average = sessionBytes / elapsed;
              const speedBps = instant > 0 ? instant * 0.35 + average * 0.65 : average;

              lastTickLoaded = sessionBytes;
              lastTickAt = now;

              const filePercent = total > 0 ? (loaded / total) * 100 : 0;
              const overallPercent = ((i + (total > 0 ? loaded / total : 0)) / uris.length) * 100;

              setUploadUi({
                visible: true,
                current: i + 1,
                total: uris.length,
                overallPercent,
                filePercent,
                speedBps,
                loadedBytes: sessionBytes,
                totalBytes: total > 0 ? sessionBytes - loaded + total + (uris.length - 1 - i) * total : 0,
              });
            },
          },
        });

        uploaded += 1;
        setUploadUi((prev) => ({
          ...prev,
          current: Math.min(i + 2, uris.length),
          overallPercent: ((i + 1) / uris.length) * 100,
          filePercent: 100,
        }));
      }

      await queryClient.invalidateQueries({ queryKey: ['member-photos', member.id] });
      showToast(uploaded === 1 ? 'Photo added' : `${uploaded} photos added`);
    } catch (e) {
      await queryClient.invalidateQueries({ queryKey: ['member-photos', member.id] });
      const cancelled = e instanceof UploadAbortedError || (e instanceof Error && e.name === 'AbortError');

      if (cancelled) {
        showToast(
          uploaded > 0
            ? `Cancelled · ${uploaded} photo${uploaded === 1 ? '' : 's'} saved`
            : 'Upload cancelled'
        );
      } else {
        const remaining = uris.length - uploaded;
        showToast(
          e instanceof Error
            ? uploaded > 0
              ? `${uploaded} uploaded, ${remaining} failed: ${e.message}`
              : e.message
            : 'Upload failed'
        );
      }
    } finally {
      abortRef.current = null;
      savingRef.current = false;
      setSaving(false);
      setUploadUi(EMPTY_UPLOAD_PROGRESS);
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
            const idx = galleryPhotos.findIndex((p) => p.id === photo.id);
            const next = galleryPhotos[idx + 1] ?? galleryPhotos[idx - 1] ?? null;
            await deleteTransformationPhoto(photo);
            setViewer(next);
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
            {formatDayMonth(member.joining_date ?? calendarDateFromTimestamp(member.created_at))} ·{' '}
            {member.status === 'new'
              ? 'New'
              : member.status === 'active'
                ? 'Active'
                : member.status === 'expiring'
                  ? 'Expiring'
                  : member.status === 'expired'
                    ? 'Expired'
                    : member.status === 'paused'
                      ? 'Paused'
                      : 'No plan'}
          </Text>
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} />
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
                <Ionicons name="sparkles" size={16} color={colors.primary} />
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
                    <PressableHighlight
                      key={photo.id}
                      onPress={() => setViewer(photo)}
                      radius={12}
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
                    </PressableHighlight>
                  ))}
                </View>
              </View>
            ))
          )}

          <View className="mt-2 flex-row justify-center gap-2">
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
              className="flex-row items-center gap-2 rounded-full px-4 py-3"
              style={{ backgroundColor: colors.primary }}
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

      <Modal
        visible={!!viewer}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setViewer(null)}
      >
        <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000000' }}>
          <View
            style={{
              paddingTop: insets.top + 8,
              paddingHorizontal: 12,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              zIndex: 2,
            }}
          >
            <Pressable
              onPress={() => setViewer(null)}
              style={{
                height: 40,
                width: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 20,
                backgroundColor: 'rgba(255,255,255,0.12)',
              }}
            >
              <Ionicons name="close" size={22} color="#FFF" />
            </Pressable>

            {galleryPhotos.length > 0 ? (
              <Text
                style={{
                  fontFamily: 'Poppins_500Medium',
                  fontSize: 13,
                  color: 'rgba(255,255,255,0.7)',
                }}
              >
                {viewerIndex + 1} / {galleryPhotos.length}
              </Text>
            ) : (
              <View style={{ width: 40 }} />
            )}

            <Pressable
              onPress={() => viewer && confirmDelete(viewer)}
              style={{
                height: 40,
                width: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 20,
                backgroundColor: 'rgba(255,255,255,0.12)',
              }}
            >
              <Ionicons name="trash" size={20} color={colors.primary} />
            </Pressable>
          </View>

          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            {viewer && galleryItems.length > 0 ? (
              <ZoomableImage
                items={galleryItems}
                index={viewerIndex}
                onIndexChange={onViewerIndexChange}
                width={SCREEN_W}
                height={VIEWER_IMAGE_H}
              />
            ) : null}
          </View>

          {viewer && showZoomHint ? (
            <Text
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: insets.bottom + 12,
                textAlign: 'center',
                color: 'rgba(255,255,255,0.45)',
                fontFamily: 'Poppins_400Regular',
                fontSize: 11,
              }}
            >
              Swipe for more · pinch to zoom
            </Text>
          ) : null}
        </GestureHandlerRootView>
      </Modal>

      <UploadProgressDialog progress={uploadUi} onCancel={cancelUpload} />

      <Modal
        visible={pendingUris.length > 0 && !saving}
        transparent
        animationType="slide"
        onRequestClose={() => setPendingUris([])}
      >
        <View className="flex-1 justify-end bg-black/60">
          <View className="rounded-t-3xl bg-white px-5 pb-8 pt-4 dark:bg-dark-card">
            <Text
              className="mb-3 text-lg text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_700Bold' }}
            >
              {pendingUris.length === 1
                ? 'Confirm photo'
                : `Confirm ${pendingUris.length} photos`}
            </Text>

            {pendingUris.length === 1 ? (
              <Image
                source={{ uri: pendingUris[0] }}
                style={{ width: '100%', height: 220, borderRadius: 16, marginBottom: 12 }}
                contentFit="cover"
              />
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingBottom: 12 }}
              >
                {pendingUris.map((uri) => (
                  <View key={uri} style={{ width: 120 }}>
                    <Image
                      source={{ uri }}
                      style={{ width: 120, height: 120, borderRadius: 14 }}
                      contentFit="cover"
                    />
                    <Pressable
                      onPress={() => removePending(uri)}
                      className="absolute right-1 top-1 h-7 w-7 items-center justify-center rounded-full bg-black/70"
                    >
                      <Ionicons name="close" size={14} color="#FFF" />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}

            <Text
              className="mb-2 text-sm text-app-muted dark:text-dark-muted"
              style={{ fontFamily: 'Poppins_500Medium' }}
            >
              Taken on
            </Text>
            <Pressable
              className="mb-4 flex-row items-center justify-between rounded-2xl bg-app-chip px-4 py-3 dark:bg-dark-elevated"
              onPress={() => setShowDate(true)}
            >
              <Text
                className="text-app-text dark:text-white"
                style={{ fontFamily: 'Poppins_500Medium' }}
              >
                {formatDayMonth(takenAt)}
              </Text>
              <Ionicons name="calendar" size={18} color="#9CA3AF" />
            </Pressable>
            {showDate ? (
              <DateTimePicker
                value={new Date(`${takenAt}T00:00:00`)}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onValueChange={(_, date) => {
                  if (Platform.OS === 'android') setShowDate(false);
                  if (date) setTakenAt(toISODateLocal(date));
                }}
                onDismiss={() => setShowDate(false)}
              />
            ) : null}
            <View className="flex-row gap-2">
              <Pressable
                className="flex-1 items-center rounded-full bg-app-chip py-3.5 dark:bg-dark-elevated"
                onPress={() => setPendingUris([])}
              >
                <Text
                  className="text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  Cancel
                </Text>
              </Pressable>
              <Pressable
                className="flex-1 items-center rounded-full py-3.5"
                style={{ backgroundColor: colors.primary }}
                onPress={() => void confirmAdd()}
                disabled={pendingUris.length === 0}
              >
                <Text className="text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                  {pendingUris.length === 1 ? 'Upload' : `Upload ${pendingUris.length}`}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
