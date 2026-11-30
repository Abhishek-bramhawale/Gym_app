import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ProgressRing } from '@/components/home/progress-ring';
import { RevenueChart } from '@/components/home/revenue-chart';
import { MemberAvatar } from '@/components/members/member-avatar';
import { AppHeader } from '@/components/ui/app-header';
import { openWhatsApp } from '@/lib/contact';
import { greetingIST } from '@/lib/ist';
import { fetchDashboardStats } from '@/lib/queries/gym-data';
function formatINR(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function HomeScreen() {
  const router = useRouter();
  const greeting = greetingIST();
  const showSun = greeting !== 'Good evening';

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: fetchDashboardStats,
  });

  function goMembers() {
    router.push('/(tabs)/members');
  }

  return (
    <SafeAreaView className="flex-1 bg-app-bg dark:bg-dark-bg" edges={['top']}>
      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <AppHeader badgeCount={data?.expireToday ?? 0} />

        <View className="mb-3 flex-row items-center gap-3 rounded-2xl bg-white px-3 py-3 dark:bg-dark-card">
          <View
            className={`h-10 w-10 items-center justify-center rounded-xl ${
              showSun ? 'bg-amber-400' : 'bg-indigo-400'
            }`}
          >
            <Ionicons name={showSun ? 'sunny' : 'moon'} size={20} color="#FFFFFF" />
          </View>
          <Text
            className="text-base text-app-text dark:text-white"
            style={{ fontFamily: 'Poppins_600SemiBold' }}
          >
            {greeting}, Owner
          </Text>
        </View>

        {isLoading ? (
          <View className="mt-20 items-center">
            <ActivityIndicator color="#E0301E" />
          </View>
        ) : error ? (
          <Pressable onPress={() => refetch()} className="mt-10 items-center">
            <Text className="text-primary" style={{ fontFamily: 'Poppins_500Medium' }}>
              Couldn’t load dashboard. Tap to retry.
            </Text>
          </Pressable>
        ) : data ? (
          <>
            {data.expireToday > 0 ? (
              <View className="mb-4 flex-row items-center rounded-2xl bg-primary px-3 py-3">
                <Ionicons name="warning" size={20} color="#FFFFFF" />
                <Text
                  className="ml-2 flex-1 text-sm text-white"
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  {data.expireToday} membership{data.expireToday === 1 ? '' : 's'} expire today
                </Text>
                <Pressable className="rounded-full bg-white px-3 py-1.5" onPress={goMembers}>
                  <Text className="text-sm text-primary" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                    View
                  </Text>
                </Pressable>
              </View>
            ) : null}

            <View className="mb-4 flex-row items-center gap-2">
              <View className="w-[28%] justify-center">
                <View className="rounded-2xl bg-white p-3 dark:bg-dark-card">
                  <View className="mb-1 flex-row items-center gap-1">
                    <Ionicons name="people" size={14} color="#22C55E" />
                    <Text
                      className="text-[10px] text-app-muted dark:text-dark-muted"
                      style={{ fontFamily: 'Poppins_400Regular' }}
                    >
                      Total Members
                    </Text>
                  </View>
                  <Text
                    className="text-2xl text-app-text dark:text-white"
                    style={{ fontFamily: 'Poppins_700Bold' }}
                  >
                    {data.total}
                  </Text>
                </View>
              </View>

              <View className="flex-1 items-center rounded-3xl bg-white p-2 dark:bg-dark-card">
                <ProgressRing
                  percent={data.activePercent}
                  active={data.active}
                  total={data.total}
                  size={148}
                />
              </View>

              <View className="w-[28%] gap-2">
                <View className="rounded-2xl bg-white p-3 dark:bg-dark-card">
                  <View className="mb-1 flex-row items-center gap-1">
                    <Ionicons name="remove-circle" size={14} color="#E0301E" />
                    <Text
                      className="text-[10px] text-app-muted dark:text-dark-muted"
                      style={{ fontFamily: 'Poppins_400Regular' }}
                    >
                      Expired
                    </Text>
                  </View>
                  <Text className="text-2xl text-primary" style={{ fontFamily: 'Poppins_700Bold' }}>
                    {data.expired}
                  </Text>
                </View>
                <View className="rounded-2xl bg-white p-3 dark:bg-dark-card">
                  <View className="mb-1 flex-row items-center gap-1">
                    <Ionicons name="time" size={14} color="#F59E0B" />
                    <Text
                      className="text-[10px] text-app-muted dark:text-dark-muted"
                      style={{ fontFamily: 'Poppins_400Regular' }}
                    >
                      Expiring this week
                    </Text>
                  </View>
                  <Text
                    className="text-2xl text-status-expiring"
                    style={{ fontFamily: 'Poppins_700Bold' }}
                  >
                    {data.expiringThisWeek}
                  </Text>
                </View>
              </View>
            </View>

            <View className="mb-4 rounded-3xl bg-white p-4 dark:bg-dark-card">
              <View className="mb-3 flex-row items-end justify-between">
                <Text
                  className="text-lg text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_700Bold' }}
                >
                  This Month
                </Text>
                <Text style={{ fontFamily: 'Poppins_600SemiBold' }}>
                  <Text className="text-app-text dark:text-white">{formatINR(data.monthRevenue)} </Text>
                  <Text className="text-primary">revenue</Text>
                </Text>
              </View>

              <View className="mb-2 flex-row gap-2">
                <View className="rounded-full bg-status-active/20 px-3 py-1.5">
                  <Text
                    className="text-xs text-status-active"
                    style={{ fontFamily: 'Poppins_500Medium' }}
                  >
                    New joins {data.newJoins}
                  </Text>
                </View>
                <View className="rounded-full bg-primary/20 px-3 py-1.5">
                  <Text className="text-xs text-primary" style={{ fontFamily: 'Poppins_500Medium' }}>
                    Renewals {data.renewals}
                  </Text>
                </View>
              </View>

              <Text
                className="mt-2 text-sm text-app-text dark:text-white"
                style={{ fontFamily: 'Poppins_600SemiBold' }}
              >
                Monthly Revenue
              </Text>
              <RevenueChart data={data.monthlyRevenue} />
            </View>

            <View className="mb-2 flex-row items-center justify-between">
              <Text
                className="text-lg text-app-text dark:text-white"
                style={{ fontFamily: 'Poppins_700Bold' }}
              >
                Expiring soon
              </Text>
              <Pressable onPress={goMembers}>
                <Text className="text-sm text-primary" style={{ fontFamily: 'Poppins_500Medium' }}>
                  See all
                </Text>
              </Pressable>
            </View>

            {data.expiringSoon.length === 0 ? (
              <Text
                className="text-sm text-app-muted dark:text-dark-muted"
                style={{ fontFamily: 'Poppins_400Regular' }}
              >
                No memberships expiring soon
              </Text>
            ) : (
              data.expiringSoon.map((member) => (
                <View
                  key={member.id}
                  className="mb-2 flex-row items-center rounded-2xl bg-white p-3 dark:bg-dark-card"
                >
                  <MemberAvatar name={member.full_name} uri={member.photo_url} size={44} />
                  <View className="ml-3 flex-1">
                    <Text
                      className="text-sm text-app-text dark:text-white"
                      style={{ fontFamily: 'Poppins_600SemiBold' }}
                    >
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
                    className="h-10 w-10 items-center justify-center rounded-full bg-[#25D366]"
                    onPress={() => openWhatsApp(member.phone)}
                  >
                    <Ionicons name="logo-whatsapp" size={20} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))
            )}

            {isRefetching ? (
              <View className="mt-4">
                <ActivityIndicator color="#E0301E" />
              </View>
            ) : null}
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
