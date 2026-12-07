import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { DraggableBottomSheet } from '@/components/ui/draggable-bottom-sheet';
import { FieldLabel } from '@/components/ui/field-label';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { ListSkeleton } from '@/components/ui/skeleton';
import { formatINR } from '@/lib/format';
import {
  createPlan,
  deactivatePlan,
  fetchActivePlans,
  updatePlan,
  type PlanInput,
} from '@/lib/queries/plans';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';
import type { PlanRow } from '@/types/plans';

type FormState = {
  name: string;
  duration_months: string;
  price_without_trainer: string;
  price_with_trainer: string;
};

const EMPTY_FORM: FormState = {
  name: '',
  duration_months: '',
  price_without_trainer: '',
  price_with_trainer: '',
};

function planToForm(plan: PlanRow): FormState {
  return {
    name: plan.name,
    duration_months: String(plan.duration_months),
    price_without_trainer: String(plan.price_without_trainer),
    price_with_trainer: String(plan.price_with_trainer),
  };
}

function parseForm(form: FormState): PlanInput | string {
  const name = form.name.trim();
  if (!name) return 'Enter a plan name';

  const duration_months = Number(form.duration_months);
  if (!Number.isInteger(duration_months) || duration_months <= 0) {
    return 'Duration must be a whole number of months';
  }

  const price_without_trainer = Number(form.price_without_trainer);
  const price_with_trainer = Number(form.price_with_trainer);
  if (
    Number.isNaN(price_without_trainer) ||
    price_without_trainer < 0 ||
    Number.isNaN(price_with_trainer) ||
    price_with_trainer < 0
  ) {
    return 'Enter valid prices';
  }

  return { name, duration_months, price_without_trainer, price_with_trainer };
}

export default function PlansPricingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);

  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['plans-active'],
    queryFn: fetchActivePlans,
  });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<PlanRow | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const saveLockRef = useRef(false);

  useEffect(() => {
    if (!sheetOpen) return;
    setForm(editing ? planToForm(editing) : EMPTY_FORM);
  }, [sheetOpen, editing]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const parsed = parseForm(form);
      if (typeof parsed === 'string') throw new Error(parsed);
      if (editing) return updatePlan(editing.id, parsed);
      return createPlan(parsed);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['plans-active'] });
      showToast(editing ? 'Plan updated' : 'Plan added');
      setSheetOpen(false);
      setEditing(null);
    },
    onError: (e) => {
      showToast(e instanceof Error ? e.message : 'Save failed');
    },
    onSettled: () => {
      saveLockRef.current = false;
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => deactivatePlan(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['plans-active'] });
      showToast('Plan deactivated');
      setSheetOpen(false);
      setEditing(null);
    },
    onError: (e) => {
      showToast(e instanceof Error ? e.message : 'Deactivate failed');
    },
  });

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setSheetOpen(true);
  }

  function openEdit(plan: PlanRow) {
    setEditing(plan);
    setForm(planToForm(plan));
    setSheetOpen(true);
  }

  const busy = saveMutation.isPending || deactivateMutation.isPending;

  function handleSave() {
    if (busy || saveLockRef.current) return;
    saveLockRef.current = true;
    saveMutation.mutate();
  }

  function confirmDeactivate() {
    if (!editing || busy) return;
    Alert.alert(
      'Deactivate plan?',
      `${editing.name} will be hidden from Add Member / Add Payment. Existing payments keep their history.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Deactivate',
          style: 'destructive',
          onPress: () => deactivateMutation.mutate(editing.id),
        },
      ]
    );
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
          Plans & Pricing
        </Text>
      </View>

      {isLoading ? (
        <ListSkeleton count={6} />
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
          keyboardShouldPersistTaps="handled"
        >
          {plans.length === 0 ? (
            <Text
              style={{
                fontFamily: 'Poppins_400Regular',
                color: colors.muted,
                textAlign: 'center',
                marginTop: 40,
              }}
            >
              No active plans. Tap Add to create one.
            </Text>
          ) : (
            plans.map((plan) => (
              <PressableHighlight
                key={plan.id}
                onPress={() => openEdit(plan)}
                radius={20}
                style={{
                  backgroundColor: colors.card,
                  padding: 16,
                  marginBottom: 12,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text
                    style={{
                      flex: 1,
                      fontFamily: 'Poppins_700Bold',
                      fontSize: 16,
                      color: colors.text,
                    }}
                  >
                    {plan.name}
                  </Text>
                  <Ionicons name="create-outline" size={18} color={colors.muted} />
                </View>
                <Text
                  style={{
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 13,
                    color: colors.muted,
                    marginTop: 4,
                  }}
                >
                  {plan.duration_months} month{plan.duration_months > 1 ? 's' : ''}
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    marginTop: 14,
                  }}
                >
                  <View>
                    <Text
                      style={{
                        fontFamily: 'Poppins_400Regular',
                        fontSize: 11,
                        color: colors.muted,
                      }}
                    >
                      Without trainer
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Poppins_600SemiBold',
                        fontSize: 15,
                        color: colors.text,
                        marginTop: 2,
                      }}
                    >
                      {formatINR(plan.price_without_trainer)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={{
                        fontFamily: 'Poppins_400Regular',
                        fontSize: 11,
                        color: colors.muted,
                      }}
                    >
                      With trainer
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Poppins_600SemiBold',
                        fontSize: 15,
                        color: colors.primary,
                        marginTop: 2,
                      }}
                    >
                      {formatINR(plan.price_with_trainer)}
                    </Text>
                  </View>
                </View>
              </PressableHighlight>
            ))
          )}
        </ScrollView>
      )}

      <Pressable
        onPress={openCreate}
        accessibilityLabel="Add plan"
        style={{
          position: 'absolute',
          right: 20,
          bottom: Math.max(insets.bottom, 16) + 8,
          height: 56,
          width: 56,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primary,
          elevation: 4,
          shadowColor: '#000',
          shadowOpacity: 0.2,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 3 },
        }}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </Pressable>

      <DraggableBottomSheet
        visible={sheetOpen}
        onClose={() => {
          if (busy) return;
          setSheetOpen(false);
          setEditing(null);
        }}
        footer={
          <View>
            <Pressable
              onPress={handleSave}
              disabled={busy}
              style={{
                alignItems: 'center',
                borderRadius: 999,
                paddingVertical: 13,
                backgroundColor: colors.primary,
                opacity: busy ? 0.7 : 1,
              }}
            >
              {saveMutation.isPending ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: '#FFFFFF' }}>
                  Save
                </Text>
              )}
            </Pressable>
            {editing ? (
              <Pressable
                onPress={confirmDeactivate}
                disabled={busy}
                style={{
                  marginTop: 8,
                  alignItems: 'center',
                  paddingVertical: 10,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 14,
                    color: colors.statusExpired,
                  }}
                >
                  Delete plan
                </Text>
              </Pressable>
            ) : null}
          </View>
        }
      >
        <Text
          style={{
            fontFamily: 'Poppins_700Bold',
            fontSize: 18,
            color: colors.text,
            marginBottom: 14,
          }}
        >
          {editing ? 'Edit plan' : 'New plan'}
        </Text>

        <FieldLabel
          required
          color={colors.muted}
          style={{ marginBottom: 6, marginTop: 4, fontFamily: 'Poppins_500Medium', fontSize: 12 }}
        >
          Name
        </FieldLabel>
        <TextInput
          value={form.name}
          onChangeText={(name) => setForm((f) => ({ ...f, name }))}
          placeholder="e.g. 3 Months"
          placeholderTextColor={colors.muted}
          style={inputStyle(colors)}
        />

        <FieldLabel
          required
          color={colors.muted}
          style={{ marginBottom: 6, marginTop: 4, fontFamily: 'Poppins_500Medium', fontSize: 12 }}
        >
          Duration (months)
        </FieldLabel>
        <TextInput
          value={form.duration_months}
          onChangeText={(duration_months) => setForm((f) => ({ ...f, duration_months }))}
          keyboardType="number-pad"
          placeholder="3"
          placeholderTextColor={colors.muted}
          style={inputStyle(colors)}
        />

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <FieldLabel
              required
              color={colors.muted}
              style={{ marginBottom: 6, marginTop: 4, fontFamily: 'Poppins_500Medium', fontSize: 12 }}
            >
              Without trainer
            </FieldLabel>
            <TextInput
              value={form.price_without_trainer}
              onChangeText={(price_without_trainer) =>
                setForm((f) => ({ ...f, price_without_trainer }))
              }
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={colors.muted}
              style={inputStyle(colors)}
            />
          </View>
          <View style={{ flex: 1 }}>
            <FieldLabel
              required
              color={colors.muted}
              style={{ marginBottom: 6, marginTop: 4, fontFamily: 'Poppins_500Medium', fontSize: 12 }}
            >
              With trainer
            </FieldLabel>
            <TextInput
              value={form.price_with_trainer}
              onChangeText={(price_with_trainer) =>
                setForm((f) => ({ ...f, price_with_trainer }))
              }
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={colors.muted}
              style={inputStyle(colors)}
            />
          </View>
        </View>
      </DraggableBottomSheet>
    </SafeAreaView>
  );
}

function inputStyle(colors: { card: string; text: string; elevated: string }) {
  return {
    borderRadius: 14,
    backgroundColor: colors.elevated,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontFamily: 'Poppins_500Medium' as const,
    fontSize: 14,
    color: colors.text,
    marginBottom: 10,
  };
}
