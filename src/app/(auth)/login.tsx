import { Image } from 'expo-image';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';

// Single owner account — create once in Supabase Dashboard
// (Authentication → Users → Add user). No in-app signup.

export default function LoginScreen() {
  const { isDark } = useAppTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const placeholder = isDark ? '#9CA3AF' : '#9CA3AF';

  return (
    <SafeAreaView className="flex-1 bg-app-bg dark:bg-dark-bg">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View className="flex-1 justify-center px-6">
          <View className="mb-10 items-center">
            <Image
              source={require('@/assets/images/icon.png')}
              style={{ width: 88, height: 88, borderRadius: 22 }}
              contentFit="cover"
            />
            <Text
              className="mt-4 text-2xl text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_700Bold' }}
            >
              HI-FI FITNESS
            </Text>
            <Text
              className="mt-1 text-sm text-app-muted dark:text-dark-muted"
              style={{ fontFamily: 'Poppins_400Regular' }}
            >
              Owner sign in
            </Text>
          </View>

          <View className="rounded-[24px] bg-white p-5 shadow-sm dark:bg-dark-card">
            <Text
              className="mb-2 text-sm text-app-muted dark:text-dark-muted"
              style={{ fontFamily: 'Poppins_500Medium' }}
            >
              Email
            </Text>
            <TextInput
              className="mb-4 rounded-2xl bg-app-bg px-4 py-3.5 text-base text-app-text dark:bg-dark-elevated dark:text-white"
              style={{ fontFamily: 'Poppins_400Regular' }}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              placeholder="owner@gym.com"
              placeholderTextColor={placeholder}
              value={email}
              onChangeText={setEmail}
              editable={!loading}
            />

            <Text
              className="mb-2 text-sm text-app-muted dark:text-dark-muted"
              style={{ fontFamily: 'Poppins_500Medium' }}
            >
              Password
            </Text>
            <View className="mb-2 flex-row items-center rounded-2xl bg-app-bg pr-2 dark:bg-dark-elevated">
              <TextInput
                className="flex-1 px-4 py-3.5 text-base text-app-text dark:text-white"
                style={{ fontFamily: 'Poppins_400Regular' }}
                autoCapitalize="none"
                autoCorrect={false}
                secureTextEntry={!showPassword}
                placeholder="••••••••"
                placeholderTextColor={placeholder}
                value={password}
                onChangeText={setPassword}
                editable={!loading}
                onSubmitEditing={handleLogin}
              />
              <Pressable
                className="px-3 py-2"
                onPress={() => setShowPassword((v) => !v)}
                hitSlop={8}
              >
                <Text
                  className="text-sm text-primary"
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>

            {error ? (
              <Text
                className="mb-3 text-sm text-primary"
                style={{ fontFamily: 'Poppins_400Regular' }}
              >
                {error}
              </Text>
            ) : (
              <View className="mb-3" />
            )}

            <Pressable
              className="items-center rounded-full bg-primary py-3.5 active:opacity-90"
              onPress={handleLogin}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text
                  className="text-base text-white"
                  style={{ fontFamily: 'Poppins_600SemiBold' }}
                >
                  Login
                </Text>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
