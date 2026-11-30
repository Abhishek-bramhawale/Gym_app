import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  DEFAULT_FILTERS,
  FilterSortSheet,
  type MemberFilters,
} from '@/components/members/filter-sort-sheet';
import { MemberCard } from '@/components/members/member-card';
import { AppHeader } from '@/components/ui/app-header';
import { fetchEnrichedMembers } from '@/lib/queries/gym-data';
import { useAppTheme } from '@/lib/theme-context';
import type { MemberWithMembership } from '@/types/members';

const QUICK_CHIPS = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active' },
  { key: 'expired', label: 'Expired' },
  { key: 'expiring', label: 'Expiring' },
  { key: 'Morning', label: 'Morning' },
  { key: 'Evening', label: 'Evening' },
] as const;

function applyFilters(
  members: MemberWithMembership[],
  search: string,
  filters: MemberFilters,
  quickChip: string
): MemberWithMembership[] {
  const q = search.trim().toLowerCase();

  let list = members.filter((m) => {
    if (q) {
      const phone = m.phone.replace(/\s/g, '');
      if (!m.full_name.toLowerCase().includes(q) && !phone.includes(q.replace(/\s/g, ''))) {
        return false;
      }
    }

    if (quickChip === 'Morning' || quickChip === 'Evening') {
      if ((m.batch ?? '').toLowerCase() !== quickChip.toLowerCase()) return false;
    } else if (quickChip !== 'all') {
      if (m.status !== quickChip) return false;
    }

    if (filters.status !== 'all' && m.status !== filters.status) return false;
    if (filters.planMonths != null && m.duration_months !== filters.planMonths) return false;
    if (filters.batch !== 'all' && (m.batch ?? '') !== filters.batch) return false;

    return true;
  });

  list = [...list].sort((a, b) => {
    if (filters.sortBy === 'expiry') {
      return (a.end_date ?? '9999').localeCompare(b.end_date ?? '9999');
    }
    if (filters.sortBy === 'joining') {
      return b.created_at.localeCompare(a.created_at);
    }
    return a.full_name.localeCompare(b.full_name);
  });

  return list;
}

export default function MembersScreen() {
  const { isDark } = useAppTheme();
  const [search, setSearch] = useState('');
  const [quickChip, setQuickChip] = useState<string>('all');
  const [draftFilters, setDraftFilters] = useState<MemberFilters>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<MemberFilters>(DEFAULT_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['members-enriched'],
    queryFn: fetchEnrichedMembers,
  });

  const filtered = useMemo(
    () => applyFilters(data ?? [], search, appliedFilters, quickChip),
    [data, search, appliedFilters, quickChip]
  );

  return (
    <SafeAreaView className="flex-1 bg-app-bg dark:bg-dark-bg" edges={['top']}>
      <View className="px-4 pb-2">
        <AppHeader />
        <View className="mb-3 flex-row items-end gap-2">
          <Text
            className="text-3xl text-app-text dark:text-white"
            style={{ fontFamily: 'Poppins_700Bold' }}
          >
            Members
          </Text>
          <Text
            className="mb-1 text-base text-app-muted dark:text-dark-muted"
            style={{ fontFamily: 'Poppins_500Medium' }}
          >
            {data?.length ?? 0}
          </Text>
        </View>

        <View className="mb-3 flex-row items-center gap-2">
          <View className="h-12 flex-1 flex-row items-center rounded-2xl bg-white px-3 dark:bg-dark-card">
            <Ionicons name="search" size={18} color={isDark ? '#9CA3AF' : '#6B7280'} />
            <TextInput
              className="ml-2 flex-1 text-sm text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_400Regular' }}
              placeholder="Search by name or phone"
              placeholderTextColor={isDark ? '#9CA3AF' : '#9CA3AF'}
              value={search}
              onChangeText={setSearch}
            />
          </View>
          <Pressable
            className="h-12 w-12 items-center justify-center rounded-2xl bg-white dark:bg-dark-card"
            onPress={() => {
              setDraftFilters(appliedFilters);
              setSheetOpen(true);
            }}
          >
            <Ionicons name="options-outline" size={20} color={isDark ? '#FFFFFF' : '#1A1A1A'} />
          </Pressable>
        </View>

        <FlatList
          horizontal
          data={QUICK_CHIPS}
          keyExtractor={(item) => item.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingBottom: 8 }}
          renderItem={({ item }) => {
            const selected = quickChip === item.key;
            return (
              <Pressable
                onPress={() => setQuickChip(item.key)}
                className={`rounded-full px-4 py-2 ${
                  selected ? 'bg-primary' : 'bg-white dark:bg-dark-card'
                }`}
              >
                <Text
                  className={`text-sm ${selected ? 'text-white' : 'text-app-text dark:text-white'}`}
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#E0301E" />
        </View>
      ) : error ? (
        <Pressable className="flex-1 items-center justify-center px-6" onPress={() => refetch()}>
          <Text className="text-center text-primary" style={{ fontFamily: 'Poppins_500Medium' }}>
            Couldn’t load members. Tap to retry.
          </Text>
        </Pressable>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 120 }}
          renderItem={({ item }) => <MemberCard member={item} />}
          ListEmptyComponent={
            <Text
              className="mt-10 text-center text-app-muted dark:text-dark-muted"
              style={{ fontFamily: 'Poppins_400Regular' }}
            >
              No members match your filters
            </Text>
          }
        />
      )}

      <FilterSortSheet
        visible={sheetOpen}
        value={draftFilters}
        onChange={setDraftFilters}
        onClose={() => setSheetOpen(false)}
        onApply={() => {
          setAppliedFilters(draftFilters);
          if (draftFilters.status !== 'all') setQuickChip(draftFilters.status);
          else if (draftFilters.batch !== 'all') setQuickChip(draftFilters.batch);
          else setQuickChip('all');
          setSheetOpen(false);
        }}
      />
    </SafeAreaView>
  );
}
