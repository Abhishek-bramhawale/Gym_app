import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { useAppTheme } from '@/lib/theme-context';
import { THEME_PRESETS, type ThemePresetId } from '@/lib/theme-presets';

export default function AppearanceScreen() {
  const router = useRouter();
  const { colors, presetId, mode, setPresetId, setMode, isDark } = useAppTheme();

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
          Appearance
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <View
          style={{
            backgroundColor: colors.card,
            borderRadius: 24,
            padding: 16,
            marginBottom: 16,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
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
              <Ionicons name={isDark ? 'moon' : 'sunny'} size={18} color={colors.text} />
            </View>
            <View>
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.text }}>
                Dark mode
              </Text>
              <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: colors.muted }}>
                Applies to the selected theme
              </Text>
            </View>
          </View>
          <Switch
            value={mode === 'dark'}
            onValueChange={(v) => setMode(v ? 'dark' : 'light')}
            trackColor={{ false: colors.elevated, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 13,
            color: colors.muted,
            marginBottom: 10,
            marginLeft: 4,
          }}
        >
          Color presets
        </Text>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {THEME_PRESETS.map((preset) => {
            const selected = preset.id === presetId;
            const swatch = mode === 'dark' ? preset.dark : preset.light;
            return (
              <PressableHighlight
                key={preset.id}
                onPress={() => setPresetId(preset.id as ThemePresetId)}
                radius={20}
                style={{
                  width: '47.5%',
                  padding: 14,
                  backgroundColor: colors.card,
                  borderWidth: selected ? 2 : 1,
                  borderColor: selected ? colors.primary : colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                  <View
                    style={{
                      flex: 1,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: swatch.bg,
                      borderWidth: 1,
                      borderColor: swatch.border,
                    }}
                  />
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: swatch.primary,
                    }}
                  />
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: swatch.card,
                      borderWidth: 1,
                      borderColor: swatch.border,
                    }}
                  />
                </View>
                <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 13, color: colors.text }}>
                  {preset.name}
                </Text>
                {selected ? (
                  <Text
                    style={{
                      fontFamily: 'Poppins_400Regular',
                      fontSize: 11,
                      color: colors.primary,
                      marginTop: 4,
                    }}
                  >
                    Selected
                  </Text>
                ) : null}
              </PressableHighlight>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
