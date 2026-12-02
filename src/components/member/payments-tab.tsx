import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Text, View, Pressable } from 'react-native';

import { MemberAvatar } from '@/components/members/member-avatar';
import { PaymentDetailSheet } from '@/components/member/payment-detail-sheet';
import { formatDayMonth } from '@/lib/ist';
import { formatINR } from '@/lib/format';
import {
  deletePayment,
  fetchMemberPayments,
  type MemberPayment,
} from '@/lib/queries/member-payments';
import type { MemberDetail } from '@/lib/queries/member-detail';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

type Props = {
  member: MemberDetail;
};

const SUB_TABS = ['Payments', 'Plan', 'Activity'] as const;

function paymentCaption(p: MemberPayment) {
  if (p.start_date && p.end_date) {
    return `${formatDayMonth(p.start_date)} → ${formatDayMonth(p.end_date)}`;
  }
  if (p.plan_name) return p.plan_name;
  if (p.duration_months) {
    return `${p.duration_months} Month${p.duration_months > 1 ? 's' : ''}`;
  }
  return 'Payment';
}

export function PaymentsTab({ member }: Props) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const [subTab, setSubTab] = useState<(typeof SUB_TABS)[number]>('Payments');
  const [selected, setSelected] = useState<MemberPayment | null>(null);

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['member-payments', member.id],
    queryFn: () => fetchMemberPayments(member.id),
  });

  const totalPaid = useMemo(
    () => payments.reduce((s, p) => s + p.amount_paid, 0),
    [payments]
  );

  const remove = useMutation({
    mutationFn: deletePayment,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['member-payments', member.id] });
      await queryClient.invalidateQueries({ queryKey: ['member-detail', member.id] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      await queryClient.invalidateQueries({ queryKey: ['payments-recent'] });
      showToast('Payment deleted');
      setSelected(null);
    },
    onError: (e) => {
      showToast(e instanceof Error ? e.message : 'Delete failed');
    },
  });

  const statusLabel =
    member.status === 'new'
      ? 'New'
      : member.status === 'active'
        ? 'Active'
        : member.status === 'expiring'
          ? 'Expiring'
          : member.status === 'expired'
            ? 'Expired'
            : 'No plan';
  const statusColor =
    member.status === 'new'
      ? colors.statusNew
      : member.status === 'active'
        ? colors.statusActive
        : member.status === 'expiring'
          ? colors.statusExpiring
          : member.status === 'expired'
            ? colors.statusExpired
            : '#9CA3AF';

  return (
    <View>
      <View className="mb-4 flex-row items-center rounded-2xl bg-white p-3 dark:bg-dark-card">
        <MemberAvatar name={member.full_name} uri={member.photo_url} size={52} />
        <View className="ml-3 flex-1">
          <Text
            className="text-base text-app-text dark:text-white"
            style={{ fontFamily: 'Poppins_600SemiBold' }}
          >
            {member.full_name}
          </Text>
          <View
            className="mt-1 flex-row items-center self-start rounded-full px-2.5 py-1"
            style={{ backgroundColor: `${statusColor}33` }}
          >
            <View className="mr-1.5 h-1.5 w-1.5 rounded-full" style={{ backgroundColor: statusColor }} />
            <Text style={{ color: statusColor, fontFamily: 'Poppins_600SemiBold', fontSize: 11 }}>
              {statusLabel}
            </Text>
          </View>
        </View>
      </View>

      <View className="mb-4 flex-row gap-2">
        {SUB_TABS.map((t) => {
          const active = subTab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setSubTab(t)}
              className={`rounded-full px-4 py-2 ${active ? '' : 'bg-app-chip dark:bg-dark-elevated'}`}
              style={active ? { backgroundColor: colors.primary } : undefined}
            >
              <Text
                className={active ? 'text-white' : 'text-app-muted dark:text-dark-muted'}
                style={{ fontFamily: 'Poppins_500Medium' }}
              >
                {t}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {subTab !== 'Payments' ? (
        <View className="items-center rounded-3xl bg-white py-12 dark:bg-dark-card">
          <Text className="text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
            {subTab} coming soon
          </Text>
        </View>
      ) : isLoading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <>
          <View className="mb-4 rounded-3xl bg-white p-4 dark:bg-dark-card">
            <Text className="text-xs text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
              Total paid
            </Text>
            <Text
              className="mt-1 text-2xl text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_700Bold' }}
            >
              {formatINR(totalPaid)}
            </Text>
          </View>

          <View className="mb-3 flex-row items-center justify-between">
            <Text className="text-base text-app-text dark:text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
              Payment History
            </Text>
            <Text className="text-sm text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
              {payments.length} payment{payments.length === 1 ? '' : 's'}
            </Text>
          </View>

          {payments.length === 0 ? (
            <Text className="mb-4 text-sm text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
              No payments yet
            </Text>
          ) : (
            <View className="relative pl-4">
              <View
                className="absolute bottom-2 left-[7px] top-2 w-0.5"
                style={{ backgroundColor: colors.primary }}
              />
              {payments.map((payment) => (
                <Pressable
                  key={payment.id}
                  className="mb-3 flex-row"
                  onPress={() => setSelected(payment)}
                >
                  <View
                    className="absolute -left-4 top-5 h-3.5 w-3.5 rounded-full border-2 bg-dark-bg"
                    style={{ borderColor: colors.primary }}
                  />
                  <View className="ml-3 flex-1 rounded-2xl bg-white p-3.5 dark:bg-dark-card">
                    <Text
                      className="text-xl text-app-text dark:text-white"
                      style={{ fontFamily: 'Poppins_700Bold' }}
                    >
                      {formatINR(payment.amount_paid)}
                    </Text>
                    <Text
                      className="mt-0.5 text-xs text-app-muted dark:text-dark-muted"
                      style={{ fontFamily: 'Poppins_400Regular' }}
                    >
                      {paymentCaption(payment)}
                    </Text>

                    <View className="mt-2 flex-row items-center justify-between">
                      <View className="flex-row flex-wrap gap-2">
                        {payment.payment_mode ? (
                          <View className="rounded-full bg-amber-500/20 px-2.5 py-1">
                            <Text className="text-[11px] text-amber-500" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                              {payment.payment_mode.toUpperCase()}
                            </Text>
                          </View>
                        ) : null}
                        <View className="rounded-full bg-app-chip px-2.5 py-1 dark:bg-dark-elevated">
                          <Text className="text-[11px] text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_500Medium' }}>
                            Receipt #{payment.receipt_number || '—'}
                          </Text>
                        </View>
                      </View>
                      <Text className="text-[11px] text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
                        {payment.payment_date
                          ? formatDayMonth(payment.payment_date)
                          : formatDayMonth(payment.created_at.slice(0, 10))}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          <Pressable
            className="mt-2 flex-row items-center justify-center gap-2 self-center rounded-full px-5 py-3"
            style={{ backgroundColor: colors.primary }}
            onPress={() =>
              router.push(`/add-payment?memberId=${member.id}` as `/add-payment?memberId=${string}`)
            }
          >
            <Ionicons name="add" size={18} color="#FFF" />
            <Text className="text-sm text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
              Add Payment
            </Text>
          </Pressable>
        </>
      )}

      <PaymentDetailSheet
        visible={!!selected}
        payment={selected}
        member={member}
        onClose={() => setSelected(null)}
        onDelete={(paymentId) => remove.mutate(paymentId)}
      />
    </View>
  );
}
