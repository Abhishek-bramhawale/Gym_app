import { Ionicons } from '@expo/vector-icons';
import { Asset } from 'expo-asset';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SquareCameraModal } from '@/components/add-member/square-camera-modal';
import { ProfilePhotoViewer } from '@/components/member/profile-photo-viewer';
import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { FormPageSkeleton } from '@/components/ui/skeleton';
import { UploadProgressDialog } from '@/components/ui/upload-progress-dialog';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { UploadAbortedError } from '@/lib/cloudinary';
import { pickFromGallery } from '@/lib/image';
import {
  clearOwnerPhoto,
  loadOwnerProfile,
  saveOwnerName,
  saveOwnerPhoto,
  type OwnerProfile,
} from '@/lib/owner-profile';
import { loadGymProfile } from '@/lib/settings-storage';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

const DEFAULT_AVATAR = require('@/assets/images/owner-avatar.jpg');

function appVersionLabel() {
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const build =
    Constants.expoConfig?.android?.versionCode ??
    Constants.expoConfig?.ios?.buildNumber ??
    Constants.nativeBuildVersion ??
    '—';
  return `v${version} · build ${build}`;
}

async function resolveDefaultAvatarUri(): Promise<string | null> {
  try {
    const asset = Asset.fromModule(DEFAULT_AVATAR);
    await asset.downloadAsync();
    return asset.localUri ?? asset.uri ?? null;
  } catch {
    return null;
  }
}

export default function OwnerProfileScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);

  const [profile, setProfile] = useState<OwnerProfile>({
    name: 'Owner',
    photoUri: null,
    email: null,
  });
  const [gymName, setGymName] = useState('HI-FI FITNESS');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerUri, setViewerUri] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('Owner');
  const uploadProgress = useUploadProgress();

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [owner, gym] = await Promise.all([loadOwnerProfile(), loadGymProfile()]);
      setProfile(owner);
      setNameDraft(owner.name);
      setGymName(gym.gym_name);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  async function openViewer() {
    if (profile.photoUri) {
      setViewerUri(profile.photoUri);
      setViewerOpen(true);
      return;
    }
    const fallback = await resolveDefaultAvatarUri();
    setViewerUri(fallback);
    setViewerOpen(true);
  }

  async function applyPhoto(uri: string) {
    setBusy(true);
    uploadProgress.begin({ subtitle: 'Uploading profile photo' });
    try {
      const url = await saveOwnerPhoto(uri, uploadProgress.uploadOptionsFor(0));
      setProfile((p) => ({ ...p, photoUri: url }));
      showToast('Profile photo updated');
    } catch (e) {
      if (e instanceof UploadAbortedError) showToast('Upload cancelled');
      else showToast(e instanceof Error ? e.message : 'Could not update photo');
    } finally {
      setBusy(false);
      uploadProgress.end();
    }
  }

  function onEditPhoto() {
    Alert.alert('Profile photo', 'Choose a source', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Camera', onPress: () => setCameraOpen(true) },
      {
        text: 'Gallery',
        onPress: () => {
          void (async () => {
            const uri = await pickFromGallery();
            if (uri) await applyPhoto(uri);
          })();
        },
      },
      ...(profile.photoUri
        ? [
            {
              text: 'Remove',
              style: 'destructive' as const,
              onPress: () => {
                void (async () => {
                  setBusy(true);
                  try {
                    await clearOwnerPhoto();
                    setProfile((p) => ({ ...p, photoUri: null }));
                    showToast('Photo removed');
                  } finally {
                    setBusy(false);
                  }
                })();
              },
            },
          ]
        : []),
    ]);
  }

  async function saveName() {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await saveOwnerName(nameDraft);
      setProfile((p) => ({ ...p, name: nameDraft.trim() || 'Owner' }));
      setEditingName(false);
      showToast('Name saved');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save name');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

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

  const avatarSource = profile.photoUri ? { uri: profile.photoUri } : DEFAULT_AVATAR;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: 16,
          paddingBottom: 8,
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
          Profile
        </Text>
      </View>

      {loading ? (
        <FormPageSkeleton />
      ) : (
        <KeyboardAwareScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          <View style={{ alignItems: 'center', marginBottom: 24, marginTop: 8 }}>
            <View style={{ position: 'relative' }}>
              <Pressable onPress={() => void openViewer()} disabled={busy}>
                <Image
                  source={avatarSource}
                  style={{ width: 112, height: 112, borderRadius: 56 }}
                  contentFit="cover"
                />
              </Pressable>
              <Pressable
                onPress={onEditPhoto}
                disabled={busy}
                hitSlop={6}
                style={{
                  position: 'absolute',
                  right: 2,
                  bottom: 2,
                  height: 34,
                  width: 34,
                  borderRadius: 17,
                  backgroundColor: colors.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderWidth: 2,
                  borderColor: colors.bg,
                }}
              >
                {busy ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : (
                  <Ionicons name="camera" size={16} color="#FFF" />
                )}
              </Pressable>
            </View>

            {editingName ? (
              <View style={{ width: '100%', marginTop: 16, gap: 8 }}>
                <TextInput
                  value={nameDraft}
                  onChangeText={setNameDraft}
                  placeholder="Your name"
                  placeholderTextColor={colors.muted}
                  style={{
                    borderRadius: 14,
                    backgroundColor: colors.card,
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 16,
                    color: colors.text,
                    textAlign: 'center',
                  }}
                  autoFocus
                />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Pressable
                    onPress={() => {
                      setNameDraft(profile.name);
                      setEditingName(false);
                    }}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      paddingVertical: 12,
                      borderRadius: 999,
                      backgroundColor: colors.elevated,
                    }}
                  >
                    <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>
                      Cancel
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void saveName()}
                    disabled={busy}
                    style={{
                      flex: 1,
                      alignItems: 'center',
                      paddingVertical: 12,
                      borderRadius: 999,
                      backgroundColor: colors.primary,
                      opacity: busy ? 0.7 : 1,
                    }}
                  >
                    {busy ? (
                      <ActivityIndicator color="#FFF" size="small" />
                    ) : (
                      <Text style={{ fontFamily: 'Poppins_600SemiBold', color: '#FFF' }}>Save</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={{ alignItems: 'center', marginTop: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 22, color: colors.text }}>
                    {profile.name}
                  </Text>
                  <Pressable
                    onPress={() => setEditingName(true)}
                    hitSlop={8}
                    accessibilityLabel="Edit name"
                  >
                    <Ionicons name="pencil" size={16} color={colors.primary} />
                  </Pressable>
                </View>
                <Text
                  style={{
                    marginTop: 4,
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 14,
                    color: colors.muted,
                  }}
                >
                  {gymName}
                </Text>
                {profile.email ? (
                  <Text
                    style={{
                      marginTop: 2,
                      fontFamily: 'Poppins_400Regular',
                      fontSize: 12,
                      color: colors.muted,
                    }}
                  >
                    {profile.email}
                  </Text>
                ) : null}
              </View>
            )}
          </View>

          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 20,
              overflow: 'hidden',
              marginBottom: 16,
            }}
          >
            <ProfileRow
              first
              colors={colors}
              icon="camera-outline"
              title="Edit profile photo"
              onPress={onEditPhoto}
            />
            <ProfileRow
              colors={colors}
              icon="key-outline"
              title="Change password"
              onPress={() => router.push('/change-password')}
            />
            <ProfileRow
              colors={colors}
              icon="information-circle-outline"
              title="App version"
              subtitle={appVersionLabel()}
              showChevron={false}
              last
            />
          </View>

          <Pressable
            onPress={confirmLogout}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              borderRadius: 999,
              backgroundColor: `${colors.statusExpired}18`,
              paddingVertical: 14,
            }}
          >
            <Ionicons name="log-out-outline" size={20} color={colors.statusExpired} />
            <Text
              style={{
                fontFamily: 'Poppins_600SemiBold',
                fontSize: 15,
                color: colors.statusExpired,
              }}
            >
              Log out
            </Text>
          </Pressable>
        </KeyboardAwareScrollView>
      )}

      <SquareCameraModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCaptured={(uri) => {
          setCameraOpen(false);
          void applyPhoto(uri);
        }}
      />

      <ProfilePhotoViewer
        visible={viewerOpen}
        uri={viewerUri}
        busy={busy}
        onClose={() => setViewerOpen(false)}
        onReplace={(source) => {
          setViewerOpen(false);
          if (source === 'camera') setCameraOpen(true);
          else {
            void (async () => {
              const uri = await pickFromGallery();
              if (uri) await applyPhoto(uri);
            })();
          }
        }}
        onRemove={() => {
          void (async () => {
            setBusy(true);
            try {
              await clearOwnerPhoto();
              setProfile((p) => ({ ...p, photoUri: null }));
              setViewerOpen(false);
              showToast('Photo removed');
            } finally {
              setBusy(false);
            }
          })();
        }}
      />

      <UploadProgressDialog
        progress={uploadProgress.progress}
        onCancel={uploadProgress.cancel}
      />
    </SafeAreaView>
  );
}

function ProfileRow({
  colors,
  icon,
  title,
  subtitle,
  onPress,
  showChevron = true,
  first,
  last,
}: {
  colors: ReturnType<typeof useAppTheme>['colors'];
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  showChevron?: boolean;
  first?: boolean;
  last?: boolean;
}) {
  const rowStyle = {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    ...(first ? { borderTopLeftRadius: 20, borderTopRightRadius: 20 } : null),
    ...(last ? { borderBottomLeftRadius: 20, borderBottomRightRadius: 20 } : null),
    ...(first && last ? { borderRadius: 20 } : null),
  };

  const body = (
    <>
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
        <Ionicons name={icon} size={20} color={colors.text} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.text }}>
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              marginTop: 2,
              fontFamily: 'Poppins_400Regular',
              fontSize: 12,
              color: colors.muted,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {showChevron && onPress ? (
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      ) : null}
    </>
  );

  if (!onPress) {
    return <View style={rowStyle}>{body}</View>;
  }
  return (
    <PressableHighlight onPress={onPress} style={rowStyle}>
      {body}
    </PressableHighlight>
  );
}
