import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ALPHABET_INDEX_GUTTER_COLLAPSED,
  ALPHABET_INDEX_GUTTER_EXPANDED,
  AlphabetIndex,
  alphabetOrder,
  buildLetterIndex,
  resolveLetterIndex,
} from '@/components/members/alphabet-index';
import { MemberAvatar } from '@/components/members/member-avatar';
import { FieldLabel } from '@/components/ui/field-label';
import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { FormPageSkeleton, ListSkeleton } from '@/components/ui/skeleton';
import { formatDayMonth, todayIST, toISODateLocal } from '@/lib/ist';
import { fetchEnrichedMembers } from '@/lib/queries/gym-data';
import { fetchMemberDetail } from '@/lib/queries/member-detail';
import {
  createSimplePaymentRecord,
  defaultStartDate,
  durationMonthsFromPrior,
  endDateFromStart,
  fetchMemberPayments,
  fetchPaymentById,
  updateSimplePaymentRecord,
} from '@/lib/queries/member-payments';
import { fetchActivePlans } from '@/lib/queries/plans';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';
import type { MemberWithMembership } from '@/types/members';

const MODES = ['Cash', 'UPI'] as const;
const FALLBACK_MONTHS = [1, 3, 6, 12];

function modeFromPayment(raw: string | null | undefined): (typeof MODES)[number] {
  return (raw ?? '').toLowerCase() === 'cash' ? 'Cash' : 'UPI';
}

export default function AddPaymentScreen() {
  const { memberId: paramMemberId, paymentId: paramPaymentId } = useLocalSearchParams<{
    memberId?: string;
    paymentId?: string;
  }>();
  const paymentId =
    typeof paramPaymentId === 'string' && paramPaymentId ? paramPaymentId : null;
  const isEditing = !!paymentId;
  const paramLockedMemberId =
    typeof paramMemberId === 'string' && paramMemberId ? paramMemberId : null;

  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);

  const [pickedMemberId, setPickedMemberId] = useState<string | null>(paramLockedMemberId);
  const [memberSearch, setMemberSearch] = useState('');
  const [months, setMonths] = useState(1);
  const [amountPaid, setAmountPaid] = useState('');
  const [startDate, setStartDate] = useState(todayIST());
  const [paymentDate, setPaymentDate] = useState(todayIST());
  const [mode, setMode] = useState<(typeof MODES)[number]>('UPI');
  const [note, setNote] = useState('');
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showPayPicker, setShowPayPicker] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const allowLeaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const baselineRef = useRef<string | null>(null);
  const [startReady, setStartReady] = useState(false);
  const [monthsReady, setMonthsReady] = useState(false);
  const [editHydrated, setEditHydrated] = useState(false);
  const [indexExpanded, setIndexExpanded] = useState(true);
  const memberListRef = useRef<FlatList<MemberWithMembership>>(null);

  const { data: existingPayment, isLoading: paymentLoading } = useQuery({
    queryKey: ['payment-detail', paymentId],
    queryFn: () => fetchPaymentById(paymentId!),
    enabled: isEditing,
  });

  const lockedMemberId =
    paramLockedMemberId ?? (isEditing ? existingPayment?.member_id ?? null : null);

  const memberId = lockedMemberId ?? pickedMemberId;

  const { data: memberDetail, isLoading: detailLoading } = useQuery({
    queryKey: ['member-detail', memberId],
    queryFn: () => fetchMemberDetail(memberId!),
    enabled: !!memberId,
  });

  const { data: allMembers = [], isLoading: membersLoading } = useQuery({
    queryKey: ['members-enriched'],
    queryFn: fetchEnrichedMembers,
    enabled: !lockedMemberId && !isEditing,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['plans-active'],
    queryFn: fetchActivePlans,
  });

  const pickedMember = useMemo(
    () => allMembers.find((m) => m.id === pickedMemberId) ?? null,
    [allMembers, pickedMemberId]
  );

  const displayMember = memberDetail ?? pickedMember;

  const { data: payments = [], isLoading: paymentsLoading } = useQuery({
    queryKey: ['member-payments', memberId],
    queryFn: () => fetchMemberPayments(memberId!),
    enabled: !!memberId && !isEditing,
  });

  const monthOptions = useMemo(() => {
    const fromPlans = plans.map((p) => p.duration_months).filter((n) => n > 0);
    const editMonths =
      existingPayment?.duration_months && existingPayment.duration_months > 0
        ? [existingPayment.duration_months]
        : [];
    const set = new Set([...fromPlans, ...FALLBACK_MONTHS, ...editMonths]);
    return [...set].sort((a, b) => a - b);
  }, [plans, existingPayment?.duration_months]);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.duration_months === months) ?? null,
    [plans, months]
  );

  const endDate = endDateFromStart(startDate, months);

  const displayMemberInfo = displayMember
    ? {
        full_name: displayMember.full_name,
        photo_url: displayMember.photo_url,
      }
    : existingPayment
      ? {
          full_name: existingPayment.member.full_name,
          photo_url: existingPayment.member.photo_url,
        }
      : null;

  useEffect(() => {
    if (isEditing) return;
    setStartReady(false);
    setMonthsReady(false);
  }, [memberId, isEditing]);

  useEffect(() => {
    if (!isEditing || !existingPayment || editHydrated) return;
    setPickedMemberId(existingPayment.member_id);
    const duration =
      existingPayment.duration_months && existingPayment.duration_months > 0
        ? existingPayment.duration_months
        : 1;
    setMonths(duration);
    setAmountPaid(String(existingPayment.amount_paid));
    setStartDate(existingPayment.start_date || todayIST());
    setPaymentDate(existingPayment.payment_date || todayIST());
    setMode(modeFromPayment(existingPayment.payment_mode));
    setNote(existingPayment.notes ?? '');
    setStartReady(true);
    setMonthsReady(true);
    setEditHydrated(true);
  }, [isEditing, existingPayment, editHydrated]);

  useEffect(() => {
    if (isEditing || !memberId || startReady || paymentsLoading || detailLoading) return;
    setStartDate(defaultStartDate(memberDetail?.joining_date ?? null, payments));
    setStartReady(true);
  }, [
    isEditing,
    memberId,
    payments,
    paymentsLoading,
    detailLoading,
    startReady,
    memberDetail?.joining_date,
  ]);

  useEffect(() => {
    if (isEditing || !memberId || monthsReady || paymentsLoading) return;
    const prior = durationMonthsFromPrior(payments);
    const next = monthOptions.includes(prior) ? prior : monthOptions[0] ?? 1;
    setMonths(next);
    setMonthsReady(true);
  }, [isEditing, memberId, payments, paymentsLoading, monthsReady, monthOptions]);

  // Autofill amount when months / plan changes (create only — edit keeps saved amount until user picks months)
  useEffect(() => {
    if (isEditing || !monthsReady) return;
    if (selectedPlan) {
      setAmountPaid(String(selectedPlan.price_without_trainer));
    }
  }, [isEditing, selectedPlan, monthsReady, months]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return allMembers;
    return allMembers.filter(
      (m) =>
        m.full_name.toLowerCase().includes(q) ||
        m.phone.replace(/\s/g, '').includes(q.replace(/\s/g, ''))
    );
  }, [allMembers, memberSearch]);

  const showAlphabetIndex = !memberSearch.trim() && filteredMembers.length > 0;

  const { firstIndexByLetter, activeLetters, letterOrder } = useMemo(() => {
    if (!showAlphabetIndex) {
      return {
        firstIndexByLetter: new Map<string, number>(),
        activeLetters: new Set<string>(),
        letterOrder: alphabetOrder(false),
      };
    }
    const built = buildLetterIndex(filteredMembers.map((m) => m.full_name));
    return {
      ...built,
      letterOrder: alphabetOrder(built.activeLetters.has('#')),
    };
  }, [filteredMembers, showAlphabetIndex]);

  const scrollToLetter = useCallback(
    (letter: string) => {
      if (!showAlphabetIndex || filteredMembers.length === 0) return;
      const index = resolveLetterIndex(letter, firstIndexByLetter, letterOrder);
      memberListRef.current?.scrollToIndex({
        index,
        animated: false,
        viewPosition: 0,
      });
    },
    [filteredMembers.length, firstIndexByLetter, letterOrder, showAlphabetIndex]
  );

  const onScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      memberListRef.current?.scrollToOffset({
        offset: Math.max(0, info.averageItemLength * info.index),
        animated: false,
      });
      requestAnimationFrame(() => {
        memberListRef.current?.scrollToIndex({
          index: info.index,
          animated: false,
          viewPosition: 0,
        });
      });
    },
    []
  );

  function selectMonths(n: number) {
    setMonths(n);
    const plan = plans.find((p) => p.duration_months === n);
    if (plan) setAmountPaid(String(plan.price_without_trainer));
  }

  const formSnapshot = useMemo(
    () =>
      JSON.stringify({
        memberId: memberId ?? '',
        amountPaid,
        startDate,
        paymentDate,
        mode,
        note,
        months,
      }),
    [memberId, amountPaid, startDate, paymentDate, mode, note, months]
  );

  // Capture baseline once defaults / edit values settle
  useEffect(() => {
    if (baselineRef.current) return;
    if (isEditing) {
      if (editHydrated) baselineRef.current = formSnapshot;
      return;
    }
    if (memberId && startReady && monthsReady) {
      baselineRef.current = formSnapshot;
    }
  }, [isEditing, editHydrated, memberId, startReady, monthsReady, formSnapshot]);

  const hasEnteredData =
    (!!baselineRef.current && formSnapshot !== baselineRef.current) ||
    (!isEditing && !paramLockedMemberId && !!pickedMemberId && !baselineRef.current) ||
    (!!amountPaid.trim() && !baselineRef.current) ||
    (!!note.trim() && !baselineRef.current);

  dirtyRef.current = hasEnteredData;

  const leaveScreen = useCallback(() => {
    allowLeaveRef.current = true;
    if (navigation.canGoBack()) router.back();
    else router.replace('/(tabs)/payments');
  }, [navigation, router]);

  const requestLeave = useCallback(() => {
    if (allowLeaveRef.current || !dirtyRef.current) {
      leaveScreen();
      return;
    }
    Alert.alert('Discard payment?', 'You have entered payment details. Leave without saving?', [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => leaveScreen(),
      },
    ]);
  }, [leaveScreen]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      // Clear picked member first (same as header back)
      if (!paramLockedMemberId && !isEditing && pickedMemberId) {
        if (dirtyRef.current) {
          requestLeave();
          return true;
        }
        setPickedMemberId(null);
        setStartReady(false);
        setMonthsReady(false);
        baselineRef.current = null;
        return true;
      }
      requestLeave();
      return true;
    });
    return () => sub.remove();
  }, [paramLockedMemberId, isEditing, pickedMemberId, requestLeave]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (allowLeaveRef.current) return;
      if (!dirtyRef.current) return;
      e.preventDefault();
      Alert.alert('Discard payment?', 'You have entered payment details. Leave without saving?', [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            allowLeaveRef.current = true;
            const action = (e as { data?: { action?: unknown } }).data?.action;
            if (action) navigation.dispatch(action as never);
            else leaveScreen();
          },
        },
      ]);
    });
    return unsubscribe;
  }, [navigation, leaveScreen]);

  async function onSave() {
    if (savingRef.current) return;
    if (!memberId) {
      showToast('Select a member');
      return;
    }
    const paid = Number(amountPaid);
    if (!amountPaid.trim() || Number.isNaN(paid) || paid <= 0) {
      showToast('Enter amount paid');
      return;
    }

    savingRef.current = true;
    setSaving(true);
    try {
      if (isEditing && paymentId) {
        await updateSimplePaymentRecord({
          id: paymentId,
          amount_paid: paid,
          start_date: startDate,
          end_date: endDate,
          duration_months: months,
          payment_mode: mode.toLowerCase(),
          payment_date: paymentDate,
          notes: note,
        });
        await queryClient.invalidateQueries({ queryKey: ['payment-detail', paymentId] });
        await queryClient.invalidateQueries({ queryKey: ['member-payments', memberId] });
        await queryClient.invalidateQueries({ queryKey: ['member-detail', memberId] });
        await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        await queryClient.invalidateQueries({ queryKey: ['payments-recent'] });
        showToast('Payment updated');
        allowLeaveRef.current = true;
        router.replace(`/receipt/${paymentId}` as `/receipt/${string}`);
      } else {
        await createSimplePaymentRecord({
          member_id: memberId,
          amount_paid: paid,
          start_date: startDate,
          end_date: endDate,
          duration_months: months,
          payment_mode: mode.toLowerCase(),
          payment_date: paymentDate,
          notes: note,
        });
        await queryClient.invalidateQueries({ queryKey: ['member-payments', memberId] });
        await queryClient.invalidateQueries({ queryKey: ['member-detail', memberId] });
        await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
        await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
        await queryClient.invalidateQueries({ queryKey: ['payments-recent'] });
        showToast('Payment saved');
        allowLeaveRef.current = true;
        router.replace({
          pathname: '/member/[id]',
          params: { id: memberId, tab: 'Payments' },
        });
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Save failed');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  if (
    (isEditing && (paymentLoading || (!!existingPayment && !editHydrated))) ||
    (lockedMemberId && detailLoading && !isEditing)
  ) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <FormPageSkeleton />
      </SafeAreaView>
    );
  }

  if (isEditing && !existingPayment) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.primary }}>Payment not found</Text>
      </SafeAreaView>
    );
  }

  if (lockedMemberId && !memberDetail && !isEditing) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.primary }}>Member not found</Text>
      </SafeAreaView>
    );
  }

  const showPicker = !isEditing && !lockedMemberId && !pickedMemberId;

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
          onPress={() => {
            if (!lockedMemberId && pickedMemberId) {
              if (dirtyRef.current) {
                requestLeave();
                return;
              }
              setPickedMemberId(null);
              setStartReady(false);
              setMonthsReady(false);
              baselineRef.current = null;
              return;
            }
            requestLeave();
          }}
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 12,
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={{ flex: 1, fontFamily: 'Poppins_700Bold', fontSize: 20, color: colors.text }}>
          {isEditing ? 'Edit Payment' : 'Add Payment'}
        </Text>
      </View>

      {showPicker ? (
        <View style={{ flex: 1, paddingHorizontal: 16 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: 14,
              backgroundColor: colors.card,
              paddingHorizontal: 12,
              height: 44,
              marginBottom: 10,
            }}
          >
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={{
                flex: 1,
                marginLeft: 8,
                fontFamily: 'Poppins_400Regular',
                fontSize: 14,
                color: colors.text,
              }}
              placeholder="Search member"
              placeholderTextColor={colors.muted}
              value={memberSearch}
              onChangeText={setMemberSearch}
            />
          </View>
          {membersLoading ? (
            <ListSkeleton count={8} />
          ) : (
            <View style={{ flex: 1 }}>
              <FlatList
                ref={memberListRef}
                data={filteredMembers}
                keyExtractor={(item) => item.id}
                onScrollToIndexFailed={onScrollToIndexFailed}
                contentContainerStyle={{
                  paddingBottom: 32,
                  paddingRight: showAlphabetIndex
                    ? 8 +
                      (indexExpanded
                        ? ALPHABET_INDEX_GUTTER_EXPANDED
                        : ALPHABET_INDEX_GUTTER_COLLAPSED)
                    : 0,
                }}
                ListEmptyComponent={
                  <Text
                    style={{
                      textAlign: 'center',
                      marginTop: 40,
                      fontFamily: 'Poppins_400Regular',
                      color: colors.muted,
                    }}
                  >
                    No members found
                  </Text>
                }
                renderItem={({ item }: { item: MemberWithMembership }) => (
                  <PressableHighlight
                    onPress={() => {
                      setPickedMemberId(item.id);
                      setMemberSearch('');
                    }}
                    radius={14}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      marginBottom: 8,
                      backgroundColor: colors.card,
                      padding: 10,
                    }}
                  >
                    <MemberAvatar name={item.full_name} uri={item.photo_url} size={40} />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          fontFamily: 'Poppins_600SemiBold',
                          fontSize: 14,
                          color: colors.text,
                        }}
                      >
                        {item.full_name}
                      </Text>
                      <Text
                        style={{
                          fontFamily: 'Poppins_400Regular',
                          fontSize: 12,
                          color: colors.muted,
                        }}
                      >
                        {item.phone}
                      </Text>
                    </View>
                  </PressableHighlight>
                )}
              />
              {showAlphabetIndex ? (
                <AlphabetIndex
                  activeLetters={activeLetters}
                  onSelectLetter={scrollToLetter}
                  onExpandedChange={setIndexExpanded}
                  bottomInset={24}
                />
              ) : null}
            </View>
          )}
        </View>
      ) : (
        <KeyboardAwareScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}
          showsVerticalScrollIndicator={false}
        >
          {/* Compact member */}
          {displayMemberInfo ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                marginBottom: 12,
                borderRadius: 14,
                backgroundColor: colors.card,
                paddingHorizontal: 10,
                paddingVertical: 8,
              }}
            >
              <MemberAvatar
                name={displayMemberInfo.full_name}
                uri={displayMemberInfo.photo_url}
                size={40}
              />
              <Text
                style={{ flex: 1, fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.text }}
                numberOfLines={1}
              >
                {displayMemberInfo.full_name}
              </Text>
              {!lockedMemberId && !isEditing ? (
                <Pressable onPress={() => setPickedMemberId(null)} hitSlop={8}>
                  <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 12, color: colors.primary }}>
                    Change
                  </Text>
                </Pressable>
              ) : (
                <Ionicons name="lock-closed" size={14} color={colors.muted} />
              )}
            </View>
          ) : null}

          {/* Months */}
          <FieldLabel required color={colors.muted} style={{ marginBottom: 6, fontFamily: 'Poppins_500Medium', fontSize: 12 }}>
            Months
          </FieldLabel>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            {monthOptions.map((n) => {
              const selected = months === n;
              return (
                <Pressable
                  key={n}
                  onPress={() => selectMonths(n)}
                  style={{
                    minWidth: 64,
                    alignItems: 'center',
                    borderRadius: 999,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    backgroundColor: selected ? colors.primary : colors.elevated,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Poppins_600SemiBold',
                      fontSize: 13,
                      color: selected ? '#FFFFFF' : colors.text,
                    }}
                  >
                    {n} mo
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Validity start + Valid upto */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <View style={{ flex: 1 }}>
              <FieldLabel required color={colors.muted} style={{ marginBottom: 6, fontFamily: 'Poppins_500Medium', fontSize: 12 }}>
                Validity start
              </FieldLabel>
              <Pressable
                onPress={() => setShowStartPicker(true)}
                style={[
                  inputStyle(colors),
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 11,
                  },
                ]}
              >
                <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.text }}>
                  {formatDayMonth(startDate)}
                </Text>
                <Ionicons name="calendar" size={16} color={colors.muted} />
              </Pressable>
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel color={colors.muted} style={{ marginBottom: 6, fontFamily: 'Poppins_500Medium', fontSize: 12 }}>
                Valid upto
              </FieldLabel>
              <View
                style={[
                  inputStyle(colors),
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 11,
                    opacity: 0.85,
                  },
                ]}
              >
                <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.text }}>
                  {formatDayMonth(endDate)}
                </Text>
                <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 11, color: colors.muted }}>
                  {months} mo
                </Text>
              </View>
            </View>
          </View>

          {/* Amount paid + Payment date */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <View style={{ flex: 1 }}>
              <FieldLabel required color={colors.muted} style={{ marginBottom: 6, fontFamily: 'Poppins_500Medium', fontSize: 12 }}>
                Amount paid
              </FieldLabel>
              <TextInput
                style={[inputStyle(colors), { paddingVertical: 11 }]}
                keyboardType="numeric"
                value={amountPaid}
                onChangeText={setAmountPaid}
                placeholder="Enter amount"
                placeholderTextColor={colors.muted}
              />
            </View>
            <View style={{ flex: 1 }}>
              <FieldLabel required color={colors.muted} style={{ marginBottom: 6, fontFamily: 'Poppins_500Medium', fontSize: 12 }}>
                Payment date
              </FieldLabel>
              <Pressable
                onPress={() => setShowPayPicker(true)}
                style={[
                  inputStyle(colors),
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 11,
                  },
                ]}
              >
                <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.text }}>
                  {formatDayMonth(paymentDate)}
                </Text>
                <Ionicons name="calendar" size={16} color={colors.muted} />
              </Pressable>
            </View>
          </View>

          {showStartPicker ? (
            <DateTimePicker
              value={new Date(`${startDate}T00:00:00`)}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onValueChange={(_, date) => {
                if (Platform.OS === 'android') setShowStartPicker(false);
                if (date) setStartDate(toISODateLocal(date));
              }}
              onDismiss={() => setShowStartPicker(false)}
            />
          ) : null}
          {showPayPicker ? (
            <DateTimePicker
              value={new Date(`${paymentDate}T00:00:00`)}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onValueChange={(_, date) => {
                if (Platform.OS === 'android') setShowPayPicker(false);
                if (date) setPaymentDate(toISODateLocal(date));
              }}
              onDismiss={() => setShowPayPicker(false)}
            />
          ) : null}

          {/* Mode — same select style as gender */}
          <FieldLabel required color={colors.muted} style={{ marginBottom: 6, fontFamily: 'Poppins_500Medium', fontSize: 12 }}>
            Payment mode
          </FieldLabel>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            {MODES.map((m) => {
              const selected = mode === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setMode(m)}
                  style={{
                    flex: 1,
                    position: 'relative',
                    overflow: 'visible',
                    alignItems: 'center',
                    borderRadius: 16,
                    paddingVertical: 12,
                    backgroundColor: colors.card,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? colors.primary : 'transparent',
                  }}
                >
                  {selected ? (
                    <View
                      style={{
                        position: 'absolute',
                        right: -8,
                        top: -8,
                        zIndex: 2,
                        height: 22,
                        width: 22,
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderRadius: 11,
                        backgroundColor: colors.primary,
                      }}
                    >
                      <Ionicons name="checkmark" size={12} color="#FFF" />
                    </View>
                  ) : null}
                  <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.text }}>
                    {m}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Note compact */}
          <FieldLabel color={colors.muted} style={{ marginBottom: 6, fontFamily: 'Poppins_500Medium', fontSize: 12 }}>
            Note
          </FieldLabel>
          <TextInput
            style={[inputStyle(colors), { marginBottom: 16, paddingVertical: 11 }]}
            value={note}
            onChangeText={setNote}
            placeholder="Optional note"
            placeholderTextColor={colors.muted}
          />

          <PressableHighlight
            onPress={() => void onSave()}
            disabled={saving || !startReady || !monthsReady}
            radius={999}
            style={{
              alignItems: 'center',
              paddingVertical: 13,
              backgroundColor: colors.primary,
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: '#FFFFFF' }}>
                {isEditing ? 'Update Payment' : 'Save Payment'}
              </Text>
            )}
          </PressableHighlight>
        </KeyboardAwareScrollView>
      )}
    </SafeAreaView>
  );
}

function inputStyle(colors: { card: string; text: string }) {
  return {
    borderRadius: 14,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontFamily: 'Poppins_500Medium' as const,
    fontSize: 14,
    color: colors.text,
  };
}
