import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
    FlatList,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MemberAvatar } from '@/components/members/member-avatar';
import {
    DEFAULT_PAYMENT_FILTERS,
    PaymentFilterSheet,
    type PaymentFilters,
} from '@/components/payments/payment-filter-sheet';
import { AppHeader } from '@/components/ui/app-header';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { ListSkeleton } from '@/components/ui/skeleton';
import { useListEndHaptic } from '@/hooks/use-list-end-haptic';
import { useFloatingTabBarClearance } from '@/lib/floating-tab-bar';
import { formatINR } from '@/lib/format';
import {
  addDaysISO,
  calendarDateFromTimestamp,
  currentYearMonthIST,
  formatDayMonth,
  todayIST,
} from '@/lib/ist';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';

type PaymentMember = {
  full_name: string;
  photo_url: string | null;
};

type RecentPayment = {
  id: string;
  amount_paid: number;
  payment_date: string | null;
  start_date: string | null;
  end_date: string | null;
  payment_mode: string | null;
  created_at: string;
  members: PaymentMember | PaymentMember[] | null;
};

const MODE_CHIPS = [
  { key: 'all' as const, label: 'All' },
  { key: 'cash' as const, label: 'Cash' },
  { key: 'upi' as const, label: 'UPI' },
];

async function fetchRecentPayments(): Promise<RecentPayment[]> {
  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, amount_paid, payment_date, start_date, end_date, payment_mode, created_at, members(full_name, photo_url)'
    )
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) throw error;
  return ((data ?? []) as RecentPayment[]).map((p) => ({
    ...p,
    amount_paid: Number(p.amount_paid),
  }));
}

function memberInfo(p: RecentPayment): { name: string; photo: string | null } {
  const m = p.members;
  if (!m) return { name: 'Member', photo: null };
  const row = Array.isArray(m) ? m[0] : m;
  return { name: row?.full_name ?? 'Member', photo: row?.photo_url ?? null };
}

function memberName(p: RecentPayment): string {
  return memberInfo(p).name;
}

function paymentDay(p: RecentPayment): string {
  return p.payment_date ?? calendarDateFromTimestamp(p.created_at);
}

function dateRangeStart(range: PaymentFilters['dateRange']): string | null {
  if (range === 'all') return null;
  if (range === 'this_month') return currentYearMonthIST().start;
  if (range === 'last_30') return addDaysISO(todayIST(), -29);
  return addDaysISO(todayIST(), -89);
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, 1));
  return date.toLocaleDateString('en-GB', {
    month: 'short',
    year: '2-digit',
    timeZone: 'UTC',
  });
}

function buildMonthOptions(payments: RecentPayment[]): { key: string; label: string }[] {
  const keys = new Set<string>();
  for (const p of payments) {
    keys.add(paymentDay(p).slice(0, 7));
  }
  return [...keys]
    .sort((a, b) => (a > b ? -1 : 1))
    .map((key) => ({ key, label: monthLabel(key) }));
}

function applyPaymentFilters(
  payments: RecentPayment[],
  search: string,
  filters: PaymentFilters
): RecentPayment[] {
  const q = search.trim().toLowerCase();
  const from = filters.monthKey ? null : dateRangeStart(filters.dateRange);

  let list = payments.filter((p) => {
    if (q && !memberName(p).toLowerCase().includes(q)) return false;
    if (filters.mode !== 'all') {
      const mode = (p.payment_mode ?? '').toLowerCase();
      if (mode !== filters.mode) return false;
    }
    if (filters.monthKey && paymentDay(p).slice(0, 7) !== filters.monthKey) return false;
    if (from && paymentDay(p) < from) return false;
    return true;
  });

  list = [...list].sort((a, b) => {
    if (filters.sortBy === 'amount_high') return b.amount_paid - a.amount_paid;
    if (filters.sortBy === 'amount_low') return a.amount_paid - b.amount_paid;
    const da = paymentDay(a);
    const db = paymentDay(b);
    if (filters.sortBy === 'oldest') {
      if (da !== db) return da < db ? -1 : 1;
      return a.created_at < b.created_at ? -1 : 1;
    }
    if (da !== db) return da > db ? -1 : 1;
    return a.created_at > b.created_at ? -1 : 1;
  });

  return list;
}

export default function PaymentsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draftFilters, setDraftFilters] = useState<PaymentFilters>(DEFAULT_PAYMENT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<PaymentFilters>(DEFAULT_PAYMENT_FILTERS);
  const [modeChip, setModeChip] = useState<'all' | 'cash' | 'upi'>('all');
  const onListEndHaptic = useListEndHaptic();
  const listBottomPad = useFloatingTabBarClearance();

  const { data = [], isLoading, error, refetch } = useQuery({
    queryKey: ['payments-recent'],
    queryFn: fetchRecentPayments,
  });

  const filtered = useMemo(
    () => applyPaymentFilters(data, search, appliedFilters),
    [data, search, appliedFilters]
  );

  const monthOptions = useMemo(() => buildMonthOptions(data), [data]);

  const filtersActive =
    appliedFilters.mode !== 'all' ||
    appliedFilters.dateRange !== 'all' ||
    appliedFilters.monthKey != null ||
    appliedFilters.sortBy !== DEFAULT_PAYMENT_FILTERS.sortBy;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View style={{ paddingHorizontal: 16, backgroundColor: colors.bg }}>
        <AppHeader />
        <Text
          style={{
            fontFamily: 'Poppins_700Bold',
            fontSize: 30,
            color: colors.text,
            marginBottom: 12,
          }}
        >
          Payments
        </Text>

        <View style={{ marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View
            style={{
              height: 48,
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              borderRadius: 16,
              backgroundColor: colors.card,
              paddingHorizontal: 12,
              overflow: 'hidden',
            }}
          >
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              style={{
                marginLeft: 8,
                flex: 1,
                height: 48,
                fontFamily: 'Poppins_400Regular',
                fontSize: 14,
                color: colors.text,
                paddingVertical: 0,
                paddingHorizontal: 0,
                margin: 0,
                textAlignVertical: 'center',
                includeFontPadding: false,
              }}
              placeholder="Search by member"
              placeholderTextColor={colors.muted}
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
              autoCapitalize="none"
              scrollEnabled={false}
              multiline={false}
              numberOfLines={1}
              underlineColorAndroid="transparent"
            />
            {search ? (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
          <PressableHighlight
            radius={24}
            onPress={() => {
              setDraftFilters(appliedFilters);
              setSheetOpen(true);
            }}
            style={{
              height: 48,
              width: 48,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: filtersActive ? colors.primaryMuted : colors.card,
            }}
          >
            <Ionicons
              name="options-outline"
              size={20}
              color={filtersActive ? colors.primary : colors.text}
            />
          </PressableHighlight>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 10 }}
        >
          {MODE_CHIPS.map((item) => {
            const selected = modeChip === item.key;
            return (
              <PressableHighlight
                key={item.key}
                onPress={() => {
                  setModeChip(item.key);
                  setAppliedFilters((prev) => ({ ...prev, mode: item.key }));
                  setDraftFilters((prev) => ({ ...prev, mode: item.key }));
                }}
                radius={999}
                style={{
                  paddingHorizontal: 16,
                  paddingVertical: 8,
                  backgroundColor: selected ? colors.primary : colors.card,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 14,
                    color: selected ? '#FFFFFF' : colors.text,
                  }}
                >
                  {item.label}
                </Text>
              </PressableHighlight>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <ListSkeleton count={10} />
      ) : error ? (
        <Pressable
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}
          onPress={() => void refetch()}
        >
          <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.primary }}>
            Couldn’t load payments. Tap to retry.
          </Text>
        </Pressable>
      ) : (
        <FlatList
          style={{ flex: 1, backgroundColor: colors.bg }}
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingHorizontal: 16,
            paddingBottom: listBottomPad,
            flexGrow: 1,
          }}
          onScroll={onListEndHaptic}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void onRefresh()}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <View style={{ alignItems: 'center', paddingVertical: 64 }}>
              <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.muted }}>
                {data.length === 0 ? 'No payments yet' : 'No payments match your filters'}
              </Text>
              {data.length === 0 ? (
                <PressableHighlight
                  onPress={() => router.push('/add-payment')}
                  radius={999}
                  style={{
                    marginTop: 16,
                    backgroundColor: colors.primary,
                    paddingHorizontal: 20,
                    paddingVertical: 12,
                  }}
                >
                  <Text style={{ fontFamily: 'Poppins_600SemiBold', color: '#FFFFFF' }}>
                    Add Payment
                  </Text>
                </PressableHighlight>
              ) : (
                <Pressable
                  onPress={() => {
                    setSearch('');
                    setModeChip('all');
                    setAppliedFilters(DEFAULT_PAYMENT_FILTERS);
                    setDraftFilters(DEFAULT_PAYMENT_FILTERS);
                  }}
                  style={{ marginTop: 12 }}
                >
                  <Text style={{ fontFamily: 'Poppins_600SemiBold', color: colors.primary }}>
                    Clear filters
                  </Text>
                </Pressable>
              )}
            </View>
          }
          renderItem={({ item }) => {
            const { name, photo } = memberInfo(item);
            return (
              <PressableHighlight
                onPress={() => router.push(`/receipt/${item.id}` as `/receipt/${string}`)}
                radius={16}
                style={{
                  marginBottom: 10,
                  backgroundColor: colors.card,
                  padding: 14,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <MemberAvatar name={name} uri={photo} size={48} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                    <Text
                      style={{
                        flex: 1,
                        fontFamily: 'Poppins_600SemiBold',
                        fontSize: 15,
                        color: colors.text,
                      }}
                      numberOfLines={1}
                    >
                      {name}
                    </Text>
                    <Text
                      style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: colors.text }}
                    >
                      {formatINR(item.amount_paid)}
                    </Text>
                  </View>
                  <Text
                    style={{
                      marginTop: 4,
                      fontFamily: 'Poppins_400Regular',
                      fontSize: 12,
                      color: colors.muted,
                    }}
                    numberOfLines={1}
                  >
                    {item.start_date && item.end_date
                      ? `${formatDayMonth(item.start_date)} → ${formatDayMonth(item.end_date)}`
                      : formatDayMonth(paymentDay(item))}
                    {item.payment_mode ? ` · ${item.payment_mode.toUpperCase()}` : ''}
                  </Text>
                </View>
              </PressableHighlight>
            );
          }}
        />
      )}

      <PaymentFilterSheet
        visible={sheetOpen}
        value={draftFilters}
        months={monthOptions}
        onChange={setDraftFilters}
        onClose={() => setSheetOpen(false)}
        onApply={() => {
          setAppliedFilters(draftFilters);
          setModeChip(draftFilters.mode);
          setSheetOpen(false);
        }}
      />
    </SafeAreaView>
  );
}
