import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

function PasswordField({
  label,
  value,
  onChangeText,
  placeholder,
  showPassword,
  onToggleShow,
  colors,
  marginBottom = 16,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder: string;
  showPassword: boolean;
  onToggleShow: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
  marginBottom?: number;
}) {
  return (
    <>
      <Text
        style={{
          fontFamily: 'Poppins_500Medium',
          fontSize: 13,
          color: colors.muted,
          marginBottom: 8,
        }}
      >
        {label}
      </Text>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          borderRadius: 16,
          backgroundColor: colors.card,
          paddingHorizontal: 14,
          marginBottom,
        }}
      >
        <TextInput
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!showPassword}
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="password"
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          style={{
            flex: 1,
            paddingVertical: 14,
            fontFamily: 'Poppins_500Medium',
            fontSize: 15,
            color: colors.text,
          }}
        />
        <Pressable onPress={onToggleShow} hitSlop={8}>
          <Ionicons
            name={showPassword ? 'eye-off-outline' : 'eye-outline'}
            size={20}
            color={colors.muted}
          />
        </Pressable>
      </View>
    </>
  );
}

export default function ChangePasswordScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);

  const [currentPassword, setCurrentPassword] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  async function onSave() {
    if (savingRef.current) return;
    if (!currentPassword) {
      showToast('Enter your current password');
      return;
    }
    if (password.length < 6) {
      showToast('New password must be at least 6 characters');
      return;
    }
    if (password !== confirm) {
      showToast('New passwords do not match');
      return;
    }
    if (password === currentPassword) {
      showToast('New password must be different from the current one');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user?.email) {
        throw new Error('Could not verify your account. Sign in again and retry.');
      }

      // Re-authenticate with current password before allowing a change
      const { error: verifyError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: currentPassword,
      });
      if (verifyError) {
        throw new Error('Current password is incorrect');
      }

      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;

      showToast('Password updated');
      router.back();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not update password');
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
          gap: 12,
          paddingHorizontal: 16,
          paddingBottom: 8,
        }}
      >
        <PressableHighlight
          onPress={() => router.back()}
          radius={12}
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </PressableHighlight>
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
          Enter your current password, then choose a new one. You will stay signed in on this
          device.
        </Text>

        <PasswordField
          label="Current password"
          value={currentPassword}
          onChangeText={setCurrentPassword}
          placeholder="Your existing password"
          showPassword={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
          colors={colors}
        />

        <PasswordField
          label="New password"
          value={password}
          onChangeText={setPassword}
          placeholder="At least 6 characters"
          showPassword={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
          colors={colors}
        />

        <PasswordField
          label="Confirm new password"
          value={confirm}
          onChangeText={setConfirm}
          placeholder="Repeat new password"
          showPassword={showPassword}
          onToggleShow={() => setShowPassword((v) => !v)}
          colors={colors}
          marginBottom={24}
        />

        <PressableHighlight
          onPress={() => void onSave()}
          disabled={saving}
          radius={999}
          style={{
            alignItems: 'center',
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
        </PressableHighlight>
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}
