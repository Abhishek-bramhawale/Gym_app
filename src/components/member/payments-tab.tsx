import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Text, View, Pressable } from 'react-native';

import { MemberAvatar } from '@/components/members/member-avatar';
import { formatDayMonth } from '@/lib/ist';
import { formatINR } from '@/lib/format';
import {
  fetchMemberPayments,
  type MemberPayment,
} from '@/lib/queries/member-payments';
import type { MemberDetail } from '@/lib/queries/member-detail';
import { useAppTheme } from '@/lib/theme-context';

type Props = {
  member: MemberDetail;
};

const SUB_TABS = ['Payments', 'Plan', 'Activity'] as const;

function planText(p: MemberPayment) {
  if (!p.duration_months) return p.plan_name || 'Payment';
  const trainer = p.with_trainer ? 'With Trainer' : 'Without Trainer';
  return `${p.duration_months} Month${p.duration_months > 1 ? 's' : ''} · ${trainer}`;
}

function shareWhatsApp(member: MemberDetail, payment: MemberPayment) {
  const phone = (member.whatsapp || member.phone).replace(/\D/g, '');
  const digits = phone.length === 10 ? `91${phone}` : phone;
  const amount = formatINR(payment.amount_paid);
  const date = payment.payment_date ? formatDayMonth(payment.payment_date) : '';
  const msg = encodeURIComponent(
    `HI-FI FITNESS\nPayment received: ${amount}\nPlan: ${planText(payment)}\nDate: ${date}\nReceipt #${payment.receipt_number || '—'}`
  );
  Linking.openURL(`https://wa.me/${digits}?text=${msg}`);
}

export function PaymentsTab({ member }: Props) {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const [subTab, setSubTab] = useState<(typeof SUB_TABS)[number]>('Payments');

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['member-payments', member.id],
    queryFn: () => fetchMemberPayments(member.id),
  });

  const totals = useMemo(() => {
    const totalPaid = payments.reduce((s, p) => s + p.amount_paid, 0);
    const due = payments.reduce((s, p) => s + Math.max(0, p.due_amount), 0);
    return { totalPaid, due };
  }, [payments]);

  const statusLabel =
    member.status === 'active'
      ? 'Active'
      : member.status === 'expiring'
        ? 'Expiring'
        : member.status === 'expired'
          ? 'Expired'
          : 'No plan';
  const statusColor =
    member.status === 'active'
      ? '#22C55E'
      : member.status === 'expiring'
        ? '#F59E0B'
        : member.status === 'expired'
          ? colors.primary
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
          <View className="mb-4 flex-row rounded-3xl bg-white dark:bg-dark-card">
            <View className="flex-1 p-4">
              <Text className="text-xs text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
                Total paid
              </Text>
              <Text
                className="mt-1 text-2xl text-app-text dark:text-white"
                style={{ fontFamily: 'Poppins_700Bold' }}
              >
                {formatINR(totals.totalPaid)}
              </Text>
            </View>
            <View className="w-px bg-app-border dark:bg-dark-border" />
            <View className="flex-1 p-4">
              <Text className="text-xs text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
                Due
              </Text>
              <Text
                className="mt-1 text-2xl"
                style={{ fontFamily: 'Poppins_700Bold', color: colors.primary }}
              >
                {formatINR(totals.due)}
              </Text>
            </View>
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
                <View key={payment.id} className="mb-3 flex-row">
                  <View
                    className="absolute -left-4 top-5 h-3.5 w-3.5 rounded-full border-2 bg-dark-bg"
                    style={{ borderColor: colors.primary }}
                  />
                  <View className="ml-3 flex-1 rounded-2xl bg-white p-3.5 dark:bg-dark-card">
                    <View className="mb-1 flex-row items-start justify-between">
                      <View className="flex-1 pr-2">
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
                          {planText(payment)}
                        </Text>
                      </View>
                      <View className="flex-row gap-2">
                        <Pressable
                          className="h-9 w-9 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated"
                          onPress={() =>
                            router.push(`/receipt/${payment.id}` as `/receipt/${string}`)
                          }
                        >
                          <Ionicons name="document-text-outline" size={16} color={isDark ? '#FFF' : '#1A1A1A'} />
                        </Pressable>
                        <Pressable
                          className="h-9 w-9 items-center justify-center rounded-full"
                          style={{ backgroundColor: '#25D366' }}
                          onPress={() => shareWhatsApp(member, payment)}
                        >
                          <Ionicons name="logo-whatsapp" size={16} color="#FFF" />
                        </Pressable>
                      </View>
                    </View>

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
                        {payment.payment_date ? formatDayMonth(payment.payment_date) : formatDayMonth(payment.created_at.slice(0, 10))}
                      </Text>
                    </View>
                  </View>
                </View>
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
    </View>
  );
}
