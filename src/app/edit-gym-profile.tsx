import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SquareCameraModal } from '@/components/add-member/square-camera-modal';
import { FieldLabel } from '@/components/ui/field-label';
import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { FormPageSkeleton } from '@/components/ui/skeleton';
import { UploadProgressDialog } from '@/components/ui/upload-progress-dialog';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { UploadAbortedError } from '@/lib/cloudinary';
import { pickFromGallery } from '@/lib/image';
import { loadGymProfile, saveGymProfile } from '@/lib/settings-storage';
import { useAppTheme } from '@/lib/theme-context';
import { removeGymLogoFromStorage, uploadGymLogo } from '@/lib/upload-avatar';
import { useUiStore } from '@/store/ui-store';

export default function EditGymProfileScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const [name, setName] = useState('HI-FI FITNESS');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const uploadProgress = useUploadProgress();

  useEffect(() => {
    void (async () => {
      const profile = await loadGymProfile();
      setName(profile.gym_name);
      setLogoUrl(profile.logo_url);
      setLoading(false);
    })();
  }, []);

  async function applyLogo(uri: string) {
    setUploadingLogo(true);
    uploadProgress.begin({ subtitle: 'Uploading gym logo' });
    try {
      const url = await uploadGymLogo(uri, uploadProgress.uploadOptionsFor(0));
      await saveGymProfile({ logo_url: url });
      setLogoUrl(url);
      showToast('Logo updated');
    } catch (e) {
      if (e instanceof UploadAbortedError) showToast('Upload cancelled');
      else showToast(e instanceof Error ? e.message : 'Could not upload logo');
    } finally {
      setUploadingLogo(false);
      uploadProgress.end();
    }
  }

  function onEditLogo() {
    Alert.alert('Gym logo', 'Choose a source', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Camera', onPress: () => setCameraOpen(true) },
      {
        text: 'Gallery',
        onPress: () => {
          void (async () => {
            const uri = await pickFromGallery();
            if (uri) await applyLogo(uri);
          })();
        },
      },
      ...(logoUrl
        ? [
            {
              text: 'Remove',
              style: 'destructive' as const,
              onPress: () => {
                void (async () => {
                  setUploadingLogo(true);
                  try {
                    await removeGymLogoFromStorage();
                    await saveGymProfile({ logo_url: null });
                    setLogoUrl(null);
                    showToast('Logo removed');
                  } catch (e) {
                    showToast(e instanceof Error ? e.message : 'Could not remove logo');
                  } finally {
                    setUploadingLogo(false);
                  }
                })();
              },
            },
          ]
        : []),
    ]);
  }

  async function onSave() {
    if (savingRef.current) return;
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Gym name is required');
      return;
    }
    savingRef.current = true;
    setSaving(true);
    try {
      await saveGymProfile({ gym_name: trimmed, logo_url: logoUrl });
      showToast('Gym profile updated');
      router.back();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save');
    } finally {
      savingRef.current = false;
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
          Edit gym profile
        </Text>
      </View>

      {loading ? (
        <FormPageSkeleton />
      ) : (
        <KeyboardAwareScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          <View style={{ alignItems: 'center', marginVertical: 20 }}>
            <Pressable onPress={onEditLogo} disabled={uploadingLogo} style={{ alignItems: 'center' }}>
              <View>
                <Image
                  source={logoUrl ? { uri: logoUrl } : require('@/assets/images/logo.png')}
                  style={{ width: 96, height: 96, borderRadius: 24 }}
                  contentFit="cover"
                />
                <View
                  style={{
                    position: 'absolute',
                    right: -4,
                    bottom: -4,
                    height: 32,
                    width: 32,
                    borderRadius: 16,
                    backgroundColor: colors.primary,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: 2,
                    borderColor: colors.bg,
                  }}
                >
                  {uploadingLogo ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Ionicons name="camera" size={16} color="#FFF" />
                  )}
                </View>
              </View>
              <Text
                style={{
                  marginTop: 12,
                  fontFamily: 'Poppins_500Medium',
                  fontSize: 13,
                  color: colors.primary,
                }}
              >
                {uploadingLogo ? 'Uploading…' : 'Change logo'}
              </Text>
            </Pressable>
          </View>

          <FieldLabel
            required
            color={colors.muted}
            style={{ marginBottom: 8, fontFamily: 'Poppins_500Medium', fontSize: 13 }}
          >
            Gym name
          </FieldLabel>
          <TextInput
            value={name}
            onChangeText={setName}
            style={{
              backgroundColor: colors.card,
              borderRadius: 16,
              paddingHorizontal: 16,
              paddingVertical: 14,
              color: colors.text,
              fontFamily: 'Poppins_500Medium',
              fontSize: 15,
              marginBottom: 20,
            }}
            placeholderTextColor={colors.muted}
          />

          <Pressable
            onPress={() => void onSave()}
            disabled={saving || uploadingLogo}
            style={{
              borderRadius: 999,
              backgroundColor: colors.primary,
              paddingVertical: 14,
              alignItems: 'center',
              opacity: saving || uploadingLogo ? 0.7 : 1,
            }}
          >
            {saving ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: '#FFF' }}>
                Save
              </Text>
            )}
          </Pressable>
        </KeyboardAwareScrollView>
      )}

      <SquareCameraModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCaptured={(uri) => {
          setCameraOpen(false);
          void applyLogo(uri);
        }}
      />

      <UploadProgressDialog
        progress={uploadProgress.progress}
        onCancel={uploadProgress.cancel}
      />
    </SafeAreaView>
  );
}
