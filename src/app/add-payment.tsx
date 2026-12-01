import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, Switch, Text, TextInput, View, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MemberAvatar } from '@/components/members/member-avatar';
import { addMonthsISO } from '@/lib/add-days';
import { formatDayMonth, todayIST } from '@/lib/ist';
import { formatINR } from '@/lib/format';
import { fetchMemberDetail } from '@/lib/queries/member-detail';
import {
  createPaymentRecord,
  defaultStartDate,
  fetchMemberPayments,
} from '@/lib/queries/member-payments';
import { fetchActivePlans } from '@/lib/queries/plans';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';
import type { PlanRow } from '@/types/plans';

const MODES = ['Cash', 'UPI', 'Card', 'Bank'] as const;

export default function AddPaymentScreen() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors, isDark } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);

  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [withTrainer, setWithTrainer] = useState(false);
  const [startDate, setStartDate] = useState(todayIST());
  const [paymentDate, setPaymentDate] = useState(todayIST());
  const [amountPaid, setAmountPaid] = useState('0');
  const [mode, setMode] = useState<(typeof MODES)[number]>('UPI');
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showPayPicker, setShowPayPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const [startReady, setStartReady] = useState(false);

  const { data: member, isLoading: memberLoading } = useQuery({
    queryKey: ['member-detail', memberId],
    queryFn: () => fetchMemberDetail(memberId),
    enabled: !!memberId,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['member-payments', memberId],
    queryFn: () => fetchMemberPayments(memberId),
    enabled: !!memberId,
  });

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ['plans-active'],
    queryFn: fetchActivePlans,
  });

  useEffect(() => {
    if (!member || startReady) return;
    setStartDate(defaultStartDate(member.joining_date, payments));
    setStartReady(true);
  }, [member, payments, startReady]);

  const selectedPlan: PlanRow | null = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? null,
    [plans, selectedPlanId]
  );

  const endDate = selectedPlan ? addMonthsISO(startDate, selectedPlan.duration_months) : null;
  const total = selectedPlan
    ? withTrainer
      ? selectedPlan.price_with_trainer
      : selectedPlan.price_without_trainer
    : 0;
  const paid = Math.max(0, Number(amountPaid) || 0);
  const due = Math.max(0, total - paid);

  async function onSave() {
    if (!memberId || !selectedPlan) {
      showToast('Select a plan');
      return;
    }
    setSaving(true);
    try {
      await createPaymentRecord({
        member_id: memberId,
        plan: selectedPlan,
        with_trainer: withTrainer,
        start_date: startDate,
        amount_paid: paid,
        payment_mode: mode.toLowerCase(),
        payment_date: paymentDate,
        type: 'plan',
      });
      await queryClient.invalidateQueries({ queryKey: ['member-payments', memberId] });
      await queryClient.invalidateQueries({ queryKey: ['member-detail', memberId] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      showToast('Payment saved');
      router.replace({
        pathname: '/member/[id]',
        params: { id: memberId, tab: 'Payments' },
      });
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  }

  if (memberLoading || !member) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-app-bg dark:bg-dark-bg">
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-app-bg dark:bg-dark-bg">
      <View className="flex-row items-center gap-3 px-4 pb-2 pt-1">
        <Pressable
          onPress={() => router.back()}
          className="h-10 w-10 items-center justify-center rounded-xl bg-app-chip dark:bg-dark-elevated"
        >
          <Ionicons name="arrow-back" size={20} color={isDark ? '#FFF' : '#1A1A1A'} />
        </Pressable>
        <Text className="text-xl text-app-text dark:text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
          Add Payment
        </Text>
      </View>

      <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="mb-4 flex-row items-center rounded-2xl bg-white p-3 dark:bg-dark-card">
          <MemberAvatar name={member.full_name} uri={member.photo_url} size={52} />
          <Text
            className="ml-3 flex-1 text-base text-app-text dark:text-white"
            style={{ fontFamily: 'Poppins_600SemiBold' }}
          >
            {member.full_name}
          </Text>
        </View>

        <Text className="mb-3 text-lg text-app-text dark:text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
          Select Plan
        </Text>

        {plansLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          plans.map((plan) => {
            const selected = selectedPlanId === plan.id;
            const price = withTrainer ? plan.price_with_trainer : plan.price_without_trainer;
            return (
              <Pressable
                key={plan.id}
                onPress={() => setSelectedPlanId(plan.id)}
                className={`relative mb-3 rounded-2xl bg-white p-4 dark:bg-dark-card ${
                  selected ? 'border-2' : 'border border-transparent'
                }`}
                style={selected ? { borderColor: colors.primary } : undefined}
              >
                {selected ? (
                  <View
                    className="absolute -right-2 -top-2 h-7 w-7 items-center justify-center rounded-full"
                    style={{ backgroundColor: colors.primary }}
                  >
                    <Ionicons name="checkmark" size={16} color="#FFF" />
                  </View>
                ) : null}
                <View className="flex-row items-center justify-between">
                  <Text className="text-base text-app-text dark:text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                    {plan.duration_months} Month{plan.duration_months > 1 ? 's' : ''}
                  </Text>
                  <Text className="text-base text-app-text dark:text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
                    {formatINR(price)}
                  </Text>
                </View>
              </Pressable>
            );
          })
        )}

        <View className="mb-4 flex-row items-center justify-between rounded-2xl bg-white px-4 py-3 dark:bg-dark-card">
          <View className="flex-row items-center gap-2">
            <Ionicons name="barbell" size={18} color={colors.primary} />
            <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
              With Trainer
            </Text>
          </View>
          <Switch
            value={withTrainer}
            onValueChange={setWithTrainer}
            trackColor={{ false: '#3A3A3A', true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>

        <Text className="mb-2 text-sm text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_500Medium' }}>
          Start date
        </Text>
        <Pressable
          className="mb-2 flex-row items-center justify-between rounded-2xl bg-app-chip px-4 py-3.5 dark:bg-dark-elevated"
          onPress={() => setShowStartPicker(true)}
        >
          <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
            {formatDayMonth(startDate)}
          </Text>
          <Ionicons name="calendar" size={18} color="#9CA3AF" />
        </Pressable>
        {endDate ? (
          <Text className="mb-4 text-xs text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
            End date auto: {formatDayMonth(endDate)}
          </Text>
        ) : (
          <View className="mb-4" />
        )}
        {showStartPicker ? (
          <DateTimePicker
            value={new Date(`${startDate}T00:00:00`)}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(_, date) => {
              setShowStartPicker(Platform.OS === 'ios');
              if (date) setStartDate(date.toISOString().slice(0, 10));
            }}
          />
        ) : null}

        <Text className="mb-2 text-sm text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_500Medium' }}>
          Amount paid
        </Text>
        <TextInput
          className="mb-2 rounded-2xl bg-app-chip px-4 py-3.5 text-base text-app-text dark:bg-dark-elevated dark:text-white"
          style={{ fontFamily: 'Poppins_500Medium' }}
          keyboardType="numeric"
          value={amountPaid}
          onChangeText={setAmountPaid}
          placeholder="0"
          placeholderTextColor="#9CA3AF"
        />
        <Text
          className="mb-4 text-sm"
          style={{ fontFamily: 'Poppins_500Medium', color: colors.primary }}
        >
          Balance due {formatINR(due)} · Total {formatINR(total)}
        </Text>

        <Text className="mb-2 text-sm text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_500Medium' }}>
          Payment mode
        </Text>
        <View className="mb-4 flex-row flex-wrap gap-2">
          {MODES.map((m) => {
            const selected = mode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                className={`rounded-full px-4 py-2 ${selected ? '' : 'bg-app-chip dark:bg-dark-elevated'}`}
                style={selected ? { backgroundColor: colors.primary } : undefined}
              >
                <Text
                  className={selected ? 'text-white' : 'text-app-text dark:text-white'}
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  {m}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text className="mb-2 text-sm text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_500Medium' }}>
          Payment date
        </Text>
        <Pressable
          className="mb-6 flex-row items-center justify-between rounded-2xl bg-app-chip px-4 py-3.5 dark:bg-dark-elevated"
          onPress={() => setShowPayPicker(true)}
        >
          <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
            {formatDayMonth(paymentDate)}
          </Text>
          <Ionicons name="calendar" size={18} color="#9CA3AF" />
        </Pressable>
        {showPayPicker ? (
          <DateTimePicker
            value={new Date(`${paymentDate}T00:00:00`)}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(_, date) => {
              setShowPayPicker(Platform.OS === 'ios');
              if (date) setPaymentDate(date.toISOString().slice(0, 10));
            }}
          />
        ) : null}

        <Pressable
          className="items-center rounded-full py-3.5"
          style={{ backgroundColor: colors.primary }}
          onPress={onSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <Text className="text-base text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
              Save Payment
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
