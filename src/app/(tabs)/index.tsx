import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DashboardHero } from '@/components/home/dashboard-hero';
import { ProgressRing } from '@/components/home/progress-ring';
import { RevenueChart } from '@/components/home/revenue-chart';
import { MemberAvatar } from '@/components/members/member-avatar';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { HomeSkeleton } from '@/components/ui/skeleton';
import { openWhatsApp } from '@/lib/contact';
import { formatINR } from '@/lib/format';
import { fetchDashboardStats } from '@/lib/queries/gym-data';
import { useAppTheme } from '@/lib/theme-context';

function StatCard({
  label,
  value,
  valueColor,
  icon,
  iconBg,
  onPress,
  cardBg,
  muted,
}: {
  label: string;
  value: number | string;
  valueColor: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  onPress: () => void;
  cardBg: string;
  muted: string;
}) {
  return (
    <PressableHighlight
      onPress={onPress}
      radius={24}
      style={{ backgroundColor: cardBg, padding: 12 }}
    >
      <View
        className="mb-2 h-7 w-7 items-center justify-center rounded-lg"
        style={{ backgroundColor: iconBg }}
      >
        <Ionicons name={icon} size={14} color="#FFFFFF" />
      </View>
      <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 10, color: muted }} numberOfLines={2}>
        {label}
      </Text>
      <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 22, color: valueColor, marginTop: 2 }}>
        {value}
      </Text>
    </PressableHighlight>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: fetchDashboardStats,
  });
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );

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
      <ScrollView
        style={{ flex: 1, backgroundColor: colors.bg }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <DashboardHero />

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

            <View className="mb-3 flex-row items-center" style={{ gap: 12 }}>
              <View style={{ flex: 1, gap: 8 }}>
                <StatCard
                  label="Total Members"
                  value={data.total}
                  valueColor={colors.text}
                  icon="people"
                  iconBg="#0F766E"
                  onPress={goMembers}
                  cardBg={colors.card}
                  muted={colors.muted}
                />
                <StatCard
                  label="New members"
                  value={data.newMembers}
                  valueColor={colors.statusNew}
                  icon="person-add"
                  iconBg="#1D4ED8"
                  onPress={() => goMembers('new')}
                  cardBg={colors.card}
                  muted={colors.muted}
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

              <View style={{ flex: 1, gap: 8 }}>
                <StatCard
                  label="Expired"
                  value={data.expired}
                  valueColor={colors.statusExpired}
                  icon="remove-circle"
                  iconBg="#7F1D1D"
                  onPress={() => goMembers('expired')}
                  cardBg={colors.card}
                  muted={colors.muted}
                />
                <StatCard
                  label="Expiring this week"
                  value={data.expiringThisWeek}
                  valueColor={colors.statusExpiring}
                  icon="time"
                  iconBg="#92400E"
                  onPress={() => goMembers('expiring')}
                  cardBg={colors.card}
                  muted={colors.muted}
                />
              </View>
            </View>

            <View
              className="mb-3 rounded-3xl p-3.5"
              style={{ backgroundColor: colors.card }}
            >
              <Pressable
                onPress={goPayments}
                className="mb-2.5 flex-row items-end justify-between"
              >
                <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: colors.text }}>
                  This Month
                </Text>
                <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14 }}>
                  <Text style={{ color: colors.text }}>{formatINR(data.monthRevenue)} </Text>
                  <Text style={{ color: colors.primary }}>revenue</Text>
                </Text>
              </Pressable>

              <View className="mb-2 flex-row gap-2">
                <View
                  className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
                  style={{ backgroundColor: isDark ? '#2A2A2A' : '#F0F0F3' }}
                >
                  <View className="h-1.5 w-1.5 rounded-full bg-status-active" />
                  <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 12, color: colors.text }}>
                    New joins {data.newJoins}
                  </Text>
                </View>
                <View
                  className="flex-row items-center gap-1.5 rounded-full px-3 py-1.5"
                  style={{ backgroundColor: isDark ? '#2A2A2A' : '#F0F0F3' }}
                >
                  <View
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: colors.primary }}
                  />
                  <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 12, color: colors.text }}>
                    Repeat pays {data.repeatPays}
                  </Text>
                </View>
              </View>

              <Text
                style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 13, color: colors.text, marginTop: 4 }}
              >
                Monthly Revenue
              </Text>
              <RevenueChart data={data.monthlyRevenue} />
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
                    <View className="mt-1 self-start rounded-full bg-status-expiring/20 px-2.5 py-1">
                      <Text
                        className="text-[11px] text-status-expiring"
                        style={{ fontFamily: 'Poppins_500Medium' }}
                      >
                        {member.days_to_expiry === 0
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
                      openWhatsApp(member.phone);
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
    </SafeAreaView>
  );
}
