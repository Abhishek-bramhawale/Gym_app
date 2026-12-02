import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  async function onSave() {
    if (password.length < 6) {
      showToast('Password must be at least 6 characters');
      return;
    }
    if (password !== confirm) {
      showToast('Passwords do not match');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      showToast('Password updated');
      router.back();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not update password');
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
          Change password
        </Text>
      </View>

      <KeyboardAwareScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <Text
          style={{
            fontFamily: 'Poppins_400Regular',
            fontSize: 13,
            color: colors.muted,
            marginBottom: 20,
          }}
        >
          Choose a new password for your owner account. You will stay signed in on this device.
        </Text>

        <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.muted, marginBottom: 8 }}>
          New password
        </Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: 16,
            backgroundColor: colors.card,
            paddingHorizontal: 14,
            marginBottom: 16,
          }}
        >
          <TextInput
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            placeholder="At least 6 characters"
            placeholderTextColor={colors.muted}
            style={{
              flex: 1,
              paddingVertical: 14,
              fontFamily: 'Poppins_500Medium',
              fontSize: 15,
              color: colors.text,
            }}
          />
          <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={20}
              color={colors.muted}
            />
          </Pressable>
        </View>

        <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.muted, marginBottom: 8 }}>
          Confirm password
        </Text>
        <TextInput
          value={confirm}
          onChangeText={setConfirm}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          placeholder="Repeat new password"
          placeholderTextColor={colors.muted}
          style={{
            borderRadius: 16,
            backgroundColor: colors.card,
            paddingHorizontal: 14,
            paddingVertical: 14,
            fontFamily: 'Poppins_500Medium',
            fontSize: 15,
            color: colors.text,
            marginBottom: 24,
          }}
        />

        <Pressable
          onPress={() => void onSave()}
          disabled={saving}
          style={{
            alignItems: 'center',
            borderRadius: 999,
            backgroundColor: colors.primary,
            paddingVertical: 14,
            opacity: saving ? 0.7 : 1,
          }}
        >
          {saving ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: '#FFF' }}>
              Update password
            </Text>
          )}
        </Pressable>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}
