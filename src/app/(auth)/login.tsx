import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View, type TextInput as TextInputType, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';

function toSingleLine(value: string) {
  return value.replace(/[\r\n\u2028\u2029]+/g, '');
}

export default function LoginScreen() {
  const { colors } = useAppTheme();
  const scrollRef = useRef<ScrollView>(null);
  const passwordInputRef = useRef<TextInputType>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  function scrollForEmail() {
    // Bring password field into view while typing email.
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: 160, animated: true });
    });
  }

  function scrollForPassword() {
    // Push further so Login button clears the keyboard.
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: 280, animated: true });
      setTimeout(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      }, 80);
    });
  }

  async function handleLogin() {
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedEmail || !password) {
      setError('Enter email and password');
      return;
    }

    setLoading(true);
    setError(null);

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: trimmedEmail,
      password,
    });

    setLoading(false);

    if (signInError) {
      setError(signInError.message);
      return;
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        <ScrollView
          ref={scrollRef}
          style={{ flex: 1 }}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: keyboardHeight > 0 ? 'flex-start' : 'center',
            paddingHorizontal: 24,
            paddingTop: keyboardHeight > 0 ? 12 : 24,
            paddingBottom: Math.max(keyboardHeight + 48, 40),
          }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <View className="mb-8 items-center">
            <Image
              source={require('@/assets/images/logo.png')}
              style={{ width: 140, height: 140, borderRadius: 70 }}
              contentFit="cover"
            />
            <Text
              style={{
                fontFamily: 'Poppins_700Bold',
                fontSize: 26,
                color: colors.text,
                marginTop: 14,
              }}
            >
              HI-FI FITNESS
            </Text>
            <Text
              style={{
                fontFamily: 'Poppins_400Regular',
                fontSize: 14,
                color: colors.muted,
                marginTop: 4,
              }}
            >
              Owner sign in
            </Text>
          </View>

          <View className="rounded-[24px] p-5" style={{ backgroundColor: colors.card }}>
            <Text
              style={{
                fontFamily: 'Poppins_500Medium',
                fontSize: 14,
                color: colors.muted,
                marginBottom: 8,
              }}
            >
              Email
            </Text>
            <TextInput
              className="mb-4 rounded-2xl px-4 py-3.5 text-base"
              style={{
                fontFamily: 'Poppins_400Regular',
                backgroundColor: colors.elevated,
                color: colors.text,
              }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              placeholder="owner@gym.com"
              placeholderTextColor={colors.muted}
              value={email}
              onChangeText={(text) => setEmail(toSingleLine(text))}
              editable={!loading}
              multiline={false}
              numberOfLines={1}
              scrollEnabled={false}
              returnKeyType="next"
              blurOnSubmit={false}
              onFocus={scrollForEmail}
              onSubmitEditing={() => passwordInputRef.current?.focus()}
            />

            <Text
              style={{
                fontFamily: 'Poppins_500Medium',
                fontSize: 14,
                color: colors.muted,
                marginBottom: 8,
              }}
            >
              Password
            </Text>
            <View
              className="mb-2 flex-row items-center rounded-2xl pr-1"
              style={{ backgroundColor: colors.elevated }}
            >
              <TextInput
                ref={passwordInputRef}
                className="flex-1 px-4 py-3.5 text-base"
                style={{ fontFamily: 'Poppins_400Regular', color: colors.text }}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType="password"
                autoComplete="password"
                secureTextEntry={!showPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.muted}
                value={password}
                onChangeText={(text) => setPassword(toSingleLine(text))}
                editable={!loading}
                multiline={false}
                numberOfLines={1}
                scrollEnabled={false}
                returnKeyType="done"
                onFocus={scrollForPassword}
                onSubmitEditing={handleLogin}
              />
              <Pressable
                className="h-11 w-11 items-center justify-center"
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <Ionicons
                  name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color={colors.muted}
                />
              </Pressable>
            </View>

            {error ? (
              <Text
                style={{
                  fontFamily: 'Poppins_400Regular',
                  fontSize: 14,
                  color: colors.primary,
                  marginBottom: 12,
                }}
              >
                {error}
              </Text>
            ) : (
              <View className="mb-3" />
            )}

            <Pressable
              className="items-center rounded-full py-3.5 active:opacity-90"
              style={{ backgroundColor: colors.primary }}
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text
                  style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#FFFFFF' }}
                >
                  Login
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
