import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { loadGymProfile } from '@/lib/settings-storage';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

export default function EditGymProfileScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const [name, setName] = useState('HI-FI FITNESS');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [rowId, setRowId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      const profile = await loadGymProfile();
      setName(profile.gym_name);
      setLogoUrl(profile.logo_url);
      const { data } = await supabase.from('gym_settings').select('id').limit(1).maybeSingle();
      setRowId(data?.id ?? null);
      setLoading(false);
    })();
  }, []);

  async function onSave() {
    const trimmed = name.trim();
    if (!trimmed) {
      showToast('Gym name is required');
      return;
    }
    setSaving(true);
    try {
      if (rowId) {
        const { error } = await supabase
          .from('gym_settings')
          .update({ gym_name: trimmed, updated_at: new Date().toISOString() })
          .eq('id', rowId);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('gym_settings').insert({ gym_name: trimmed });
        if (error) throw error;
      }
      showToast('Gym profile updated');
      router.back();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save');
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
          Edit gym profile
        </Text>
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <KeyboardAwareScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          <View style={{ alignItems: 'center', marginVertical: 20 }}>
            <Image
              source={logoUrl ? { uri: logoUrl } : require('@/assets/images/logo.png')}
              style={{ width: 96, height: 96, borderRadius: 24 }}
              contentFit="cover"
            />
            <Text
              style={{
                marginTop: 10,
                fontFamily: 'Poppins_400Regular',
                fontSize: 12,
                color: colors.muted,
              }}
            >
              Logo upload coming soon
            </Text>
          </View>

          <Text
            style={{
              fontFamily: 'Poppins_500Medium',
              fontSize: 13,
              color: colors.muted,
              marginBottom: 8,
            }}
          >
            Gym name
          </Text>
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
            disabled={saving}
            style={{
              borderRadius: 999,
              backgroundColor: colors.primary,
              paddingVertical: 14,
              alignItems: 'center',
              opacity: saving ? 0.7 : 1,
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
    </SafeAreaView>
  );
}
