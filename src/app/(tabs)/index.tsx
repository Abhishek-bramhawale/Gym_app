import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  DashboardHero,
  useDashboardHeroLayout,
} from '@/components/home/dashboard-hero';
import { ProgressRing } from '@/components/home/progress-ring';
import { RevenueChart } from '@/components/home/revenue-chart';
import { MemberAvatar } from '@/components/members/member-avatar';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { HomeSkeleton } from '@/components/ui/skeleton';
import { useFloatingTabBarClearance } from '@/lib/floating-tab-bar';
import { formatINR } from '@/lib/format';
import {
  fetchDashboardStats,
  type MonthlyRevenuePoint,
} from '@/lib/queries/gym-data';
import { useAppTheme } from '@/lib/theme-context';
import { openMemberWhatsApp } from '@/lib/whatsapp-member-message';
import { useUiStore } from '@/store/ui-store';

function StatCard({
  label,
  value,
  icon,
  onPress,
  cardBg,
  text,
  muted,
  accent,
}: {
  label: string;
  value: number | string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  cardBg: string;
  text: string;
  muted: string;
  accent: string;
}) {
  return (
    <PressableHighlight
      onPress={onPress}
      radius={20}
      style={{
        backgroundColor: cardBg,
        paddingVertical: 14,
        paddingHorizontal: 10,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={22} color={accent} />
      <Text
        style={{
          marginTop: 8,
          fontFamily: 'Poppins_700Bold',
          fontSize: 24,
          color: text,
          lineHeight: 28,
        }}
      >
        {value}
      </Text>
      <Text
        style={{
          marginTop: 2,
          fontFamily: 'Poppins_500Medium',
          fontSize: 11,
          color: muted,
          textAlign: 'center',
          lineHeight: 15,
        }}
        numberOfLines={2}
      >
        {label}
      </Text>
    </PressableHighlight>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const listBottomPad = useFloatingTabBarClearance();
  const { contentPadTop } = useDashboardHeroLayout();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: fetchDashboardStats,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState<MonthlyRevenuePoint | null>(null);

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

  const monthStats = useMemo(() => {
    if (selectedMonth) return selectedMonth;
    if (!data?.monthlyRevenue?.length) {
      return {
        key: '',
        label: '',
        amount: data?.monthRevenue ?? 0,
        newJoins: data?.newJoins ?? 0,
        payments: 0,
      };
    }
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return (
      data.monthlyRevenue.find((m) => m.key === key) ??
      data.monthlyRevenue[data.monthlyRevenue.length - 1]!
    );
  }, [data, selectedMonth]);

  async function onRefresh() {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }

  function goMembers(status?: 'all' | 'active' | 'expired' | 'expiring' | 'new') {
    if (!status || status === 'all') {
      router.push('/(tabs)/members');
      return;
    }
    router.push({ pathname: '/(tabs)/members', params: { status } });
  }

  function goPayments() {
    router.push('/(tabs)/payments');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={[]}>
      {/* Full-bleed scroll sits under transparent curve corners */}
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: contentPadTop,
          paddingBottom: listBottomPad,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressViewOffset={contentPadTop}
          />
        }
      >
        {isLoading ? (
          <HomeSkeleton />
        ) : error ? (
          <Pressable onPress={() => refetch()} className="mt-10 items-center">
            <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.primary }}>
              Couldn’t load dashboard. Tap to retry.
            </Text>
          </Pressable>
        ) : data ? (
          <>
            {data.expireToday > 0 ? (
              <PressableHighlight
                onPress={() => goMembers('expiring')}
                radius={24}
                style={{
                  marginBottom: 12,
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 12,
                  paddingVertical: 12,
                  backgroundColor: colors.primary,
                }}
              >
                <Ionicons name="warning" size={20} color="#FFFFFF" />
                <Text
                  className="ml-2 flex-1 text-sm text-white"
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  {data.expireToday} membership{data.expireToday === 1 ? '' : 's'} expire today
                </Text>
                <View className="rounded-full bg-white px-3 py-1.5">
                  <Text
                    className="text-sm"
                    style={{ fontFamily: 'Poppins_600SemiBold', color: colors.primary }}
                  >
                    View
                  </Text>
                </View>
              </PressableHighlight>
            ) : null}

            <View className="mb-3 flex-row items-center" style={{ gap: 10 }}>
              <View style={{ flex: 1, gap: 10 }}>
                <StatCard
                  label={'Total\nMembers'}
                  value={data.total}
                  icon="people"
                  onPress={goMembers}
                  cardBg={colors.card}
                  text={colors.text}
                  muted={colors.muted}
                  accent={colors.primary}
                />
                <StatCard
                  label={'New\nMembers'}
                  value={data.newMembers}
                  icon="person-add"
                  onPress={() => goMembers('new')}
                  cardBg={colors.card}
                  text={colors.text}
                  muted={colors.muted}
                  accent={colors.primary}
                />
              </View>

              <Pressable
                onPress={goMembers}
                style={{ width: 124, alignItems: 'center', justifyContent: 'center' }}
              >
                <ProgressRing
                  percent={data.activePercent}
                  active={data.active}
                  total={data.total}
                  size={124}
                />
              </Pressable>

              <View style={{ flex: 1, gap: 10 }}>
                <StatCard
                  label="Expired"
                  value={data.expired}
                  icon="calendar"
                  onPress={() => goMembers('expired')}
                  cardBg={colors.card}
                  text={colors.text}
                  muted={colors.muted}
                  accent={colors.primary}
                />
                <StatCard
                  label={'Expiring\nthis week'}
                  value={data.expiringThisWeek}
                  icon="time"
                  onPress={() => goMembers('expiring')}
                  cardBg={colors.card}
                  text={colors.text}
                  muted={colors.muted}
                  accent={colors.primary}
                />
              </View>
            </View>

            <View
              style={{
                marginBottom: 12,
                backgroundColor: colors.card,
                borderRadius: 24,
                paddingHorizontal: 14,
                paddingTop: 14,
                paddingBottom: 12,
              }}
            >
              <Pressable
                onPress={goPayments}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  marginBottom: 14,
                  gap: 6,
                }}
              >
                <Ionicons name="calendar-outline" size={16} color={colors.primary} />
                <Text
                  style={{ fontFamily: 'Poppins_700Bold', fontSize: 15, color: colors.text }}
                  numberOfLines={1}
                >
                  {monthStats.label
                    ? `${monthStats.label} ${monthStats.key.slice(0, 4)}`
                    : 'This Month'}
                </Text>
              </Pressable>

              <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                <View style={{ flex: 1.2, minWidth: 0, paddingRight: 6 }}>
                  <Text
                    style={{ fontFamily: 'Poppins_700Bold', fontSize: 17, color: colors.text }}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                  >
                    {formatINR(monthStats.amount)}
                  </Text>
                  <Text
                    style={{
                      marginTop: 2,
                      fontFamily: 'Poppins_400Regular',
                      fontSize: 11,
                      color: colors.muted,
                    }}
                    numberOfLines={1}
                  >
                    Total Revenue
                  </Text>
                </View>

                <View
                  style={{
                    width: StyleSheet.hairlineWidth,
                    alignSelf: 'stretch',
                    backgroundColor: colors.border,
                    marginHorizontal: 4,
                  }}
                />

                <View style={{ flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 2 }}>
                  <Text
                    style={{ fontFamily: 'Poppins_700Bold', fontSize: 17, color: colors.text }}
                    numberOfLines={1}
                  >
                    {monthStats.newJoins}
                  </Text>
                  <Text
                    style={{
                      marginTop: 2,
                      fontFamily: 'Poppins_400Regular',
                      fontSize: 11,
                      color: colors.muted,
                      textAlign: 'center',
                    }}
                    numberOfLines={1}
                  >
                    New Joins
                  </Text>
                </View>

                <View
                  style={{
                    width: StyleSheet.hairlineWidth,
                    alignSelf: 'stretch',
                    backgroundColor: colors.border,
                    marginHorizontal: 4,
                  }}
                />

                <View style={{ flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 2 }}>
                  <Text
                    style={{ fontFamily: 'Poppins_700Bold', fontSize: 17, color: colors.text }}
                    numberOfLines={1}
                  >
                    {monthStats.payments}
                  </Text>
                  <Text
                    style={{
                      marginTop: 2,
                      fontFamily: 'Poppins_400Regular',
                      fontSize: 11,
                      color: colors.muted,
                      textAlign: 'center',
                    }}
                    numberOfLines={1}
                  >
                    Payments
                  </Text>
                </View>
              </View>

              <RevenueChart
                data={data.monthlyRevenue}
                selectedKey={monthStats.key}
                onSelectMonth={setSelectedMonth}
              />
            </View>

            <View className="mb-2 flex-row items-center justify-between">
              <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: colors.text }}>
                Expiring soon
              </Text>
              <Pressable onPress={() => goMembers('expiring')} hitSlop={8}>
                <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.primary }}>
                  See all
                </Text>
              </Pressable>
            </View>

            {data.expiringSoon.length === 0 ? (
              <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 13, color: colors.muted }}>
                No memberships expiring soon
              </Text>
            ) : (
              data.expiringSoon.map((member) => (
                <PressableHighlight
                  key={member.id}
                  onPress={() =>
                    router.push({
                      pathname: '/member/[id]',
                      params: { id: member.id, tab: 'Payments' },
                    })
                  }
                  radius={24}
                  style={{
                    marginBottom: 8,
                    flexDirection: 'row',
                    alignItems: 'center',
                    padding: 12,
                    backgroundColor: colors.card,
                  }}
                >
                  <MemberAvatar name={member.full_name} uri={member.photo_url} size={44} />
                  <View className="ml-3 flex-1">
                    <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 13, color: colors.text }}>
                      {member.full_name}
                    </Text>
                    <View
                      style={{
                        marginTop: 4,
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Ionicons name="calendar-outline" size={14} color={colors.primary} />
                      <Text
                        style={{
                          fontFamily: 'Poppins_400Regular',
                          fontSize: 12,
                          color: colors.primary,
                        }}
                      >
                        {member.days_to_expiry < 0
                          ? 'Expired'
                          : member.days_to_expiry === 0
                            ? 'Expires today'
                            : `Expires in ${member.days_to_expiry} day${
                                member.days_to_expiry === 1 ? '' : 's'
                              }`}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    className="h-10 w-10 items-center justify-center rounded-full"
                    style={{ backgroundColor: '#25D366' }}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      void openMemberWhatsApp(member).catch(() =>
                        showToast('Couldn’t open WhatsApp')
                      );
                    }}
                  >
                    <Ionicons name="logo-whatsapp" size={20} color="#FFFFFF" />
                  </Pressable>
                </PressableHighlight>
              ))
            )}

          </>
        ) : null}
      </ScrollView>

      {/* Overlay hero — transparent corners let cards show behind the curve */}
      <DashboardHero />
    </SafeAreaView>
  );
}
