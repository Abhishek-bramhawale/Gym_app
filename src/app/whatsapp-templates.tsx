import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { FormPageSkeleton } from '@/components/ui/skeleton';
import {
  DEFAULT_WHATSAPP_TEMPLATES,
  loadWhatsAppTemplates,
  saveWhatsAppTemplates,
  type WhatsAppTemplates,
} from '@/lib/settings-storage';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

const TABS = [
  { key: 'expiry', label: 'Expiry' },
  { key: 'receipt', label: 'Receipt' },
  { key: 'birthday', label: 'Birthday' },
] as const;

const VARS = ['{name}', '{date}', '{amount}', '{plan}'] as const;

const SAMPLE = {
  name: 'Rahul',
  date: '15 Dec 2026',
  amount: '₹2,500',
  plan: '3 Months',
};

function fillTemplate(template: string) {
  return template
    .replaceAll('{name}', SAMPLE.name)
    .replaceAll('{date}', SAMPLE.date)
    .replaceAll('{amount}', SAMPLE.amount)
    .replaceAll('{plan}', SAMPLE.plan);
}

export default function WhatsAppTemplatesScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const inputRef = useRef<TextInput>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('expiry');
  const [templates, setTemplates] = useState<WhatsAppTemplates>(DEFAULT_WHATSAPP_TEMPLATES);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });

  useEffect(() => {
    void loadWhatsAppTemplates().then((t) => {
      setTemplates(t);
      setLoading(false);
    });
  }, []);

  const value = templates[tab];

  function setValue(next: string) {
    setTemplates((prev) => ({ ...prev, [tab]: next }));
  }

  function insertVar(token: string) {
    const start = selection.start;
    const end = selection.end;
    const next = value.slice(0, start) + token + value.slice(end);
    setValue(next);
    const cursor = start + token.length;
    setSelection({ start: cursor, end: cursor });
    requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.setNativeProps({ selection: { start: cursor, end: cursor } });
    });
  }

  async function onSave() {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await saveWhatsAppTemplates(templates);
      showToast('Templates saved');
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
          WhatsApp Templates
        </Text>
      </View>

      {loading ? (
        <FormPageSkeleton />
      ) : (
        <KeyboardAwareScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
        >
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <PressableHighlight
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  radius={999}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    paddingVertical: 10,
                    backgroundColor: active ? colors.primary : colors.elevated,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Poppins_600SemiBold',
                      fontSize: 13,
                      color: active ? '#FFFFFF' : colors.text,
                    }}
                  >
                    {t.label}
                  </Text>
                </PressableHighlight>
              );
            })}
          </View>

          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 24,
              padding: 16,
              marginBottom: 16,
            }}
          >
            <Text
              style={{
                fontFamily: 'Poppins_700Bold',
                fontSize: 16,
                color: colors.text,
                marginBottom: 12,
              }}
            >
              Message Template
            </Text>
            <TextInput
              ref={inputRef}
              value={value}
              onChangeText={setValue}
              onSelectionChange={(e) => setSelection(e.nativeEvent.selection)}
              multiline
              textAlignVertical="top"
              style={{
                minHeight: 140,
                borderRadius: 16,
                backgroundColor: colors.elevated,
                padding: 14,
                color: colors.text,
                fontFamily: 'Poppins_400Regular',
                fontSize: 14,
                lineHeight: 22,
              }}
              placeholderTextColor={colors.muted}
            />

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {VARS.map((token) => (
                <PressableHighlight
                  key={token}
                  onPress={() => insertVar(token)}
                  radius={999}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    backgroundColor: colors.elevated,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Poppins_500Medium',
                      fontSize: 12,
                      color: colors.primary,
                    }}
                  >
                    {token}
                  </Text>
                </PressableHighlight>
              ))}
            </View>
          </View>

          <Text
            style={{
              fontFamily: 'Poppins_700Bold',
              fontSize: 16,
              color: colors.text,
              marginBottom: 10,
            }}
          >
            Preview
          </Text>
          <View
            style={{
              backgroundColor: colors.card,
              borderRadius: 24,
              padding: 16,
              marginBottom: 20,
            }}
          >
            <View
              style={{
                alignSelf: 'flex-end',
                maxWidth: '92%',
                backgroundColor: '#DCF8C6',
                borderRadius: 16,
                borderTopRightRadius: 4,
                paddingHorizontal: 12,
                paddingVertical: 10,
              }}
            >
              <Text
                style={{
                  fontFamily: 'Poppins_400Regular',
                  fontSize: 14,
                  color: '#111827',
                  lineHeight: 21,
                }}
              >
                {fillTemplate(value)}
              </Text>
              <Text
                style={{
                  alignSelf: 'flex-end',
                  marginTop: 6,
                  fontFamily: 'Poppins_400Regular',
                  fontSize: 10,
                  color: '#6B7280',
                }}
              >
                10:24 AM
              </Text>
            </View>
          </View>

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
                Save Template
              </Text>
            )}
          </Pressable>
        </KeyboardAwareScrollView>
      )}
    </SafeAreaView>
  );
}
