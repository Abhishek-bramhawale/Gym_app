import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppHeader } from '@/components/ui/app-header';
import { formatINR } from '@/lib/format';
import { formatDayMonth } from '@/lib/ist';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';

type RecentPayment = {
  id: string;
  amount_paid: number;
  payment_date: string | null;
  start_date: string | null;
  end_date: string | null;
  payment_mode: string | null;
  created_at: string;
  members: { full_name: string } | { full_name: string }[] | null;
};

async function fetchRecentPayments(): Promise<RecentPayment[]> {
  const { data, error } = await supabase
    .from('payments')
    .select(
      'id, amount_paid, payment_date, start_date, end_date, payment_mode, created_at, members(full_name)'
    )
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) throw error;
  return ((data ?? []) as RecentPayment[]).map((p) => ({
    ...p,
    amount_paid: Number(p.amount_paid),
  }));
}

function memberName(p: RecentPayment): string {
  const m = p.members;
  if (!m) return 'Member';
  if (Array.isArray(m)) return m[0]?.full_name ?? 'Member';
  return m.full_name;
}

export default function PaymentsScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const [refreshing, setRefreshing] = useState(false);

  const { data = [], isLoading, error, refetch } = useQuery({
    queryKey: ['payments-recent'],
    queryFn: fetchRecentPayments,
  });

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
      <View style={{ paddingHorizontal: 16 }}>
        <AppHeader />
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            marginBottom: 12,
          }}
        >
          <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 30, color: colors.text }}>
            Payments
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add payment"
            onPress={() => router.push('/add-payment')}
            style={{
              height: 44,
              width: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.primary,
            }}
          >
            <Ionicons name="add" size={26} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>

      {isLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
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
          data={data}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120, flexGrow: 1 }}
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
                No payments yet
              </Text>
              <Pressable
                onPress={() => router.push('/add-payment')}
                style={{
                  marginTop: 16,
                  borderRadius: 999,
                  backgroundColor: colors.primary,
                  paddingHorizontal: 20,
                  paddingVertical: 12,
                }}
              >
                <Text style={{ fontFamily: 'Poppins_600SemiBold', color: '#FFFFFF' }}>
                  Add Payment
                </Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/receipt/${item.id}` as `/receipt/${string}`)}
              style={{
                marginBottom: 10,
                borderRadius: 16,
                backgroundColor: colors.card,
                padding: 14,
              }}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text
                  style={{ flex: 1, fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.text }}
                  numberOfLines={1}
                >
                  {memberName(item)}
                </Text>
                <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: colors.text }}>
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
              >
                {item.start_date && item.end_date
                  ? `${formatDayMonth(item.start_date)} → ${formatDayMonth(item.end_date)}`
                  : item.payment_date
                    ? formatDayMonth(item.payment_date)
                    : formatDayMonth(item.created_at.slice(0, 10))}
                {item.payment_mode ? ` · ${item.payment_mode.toUpperCase()}` : ''}
              </Text>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}
