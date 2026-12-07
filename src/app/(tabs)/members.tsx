import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
    ALPHABET_INDEX_GUTTER_COLLAPSED,
    ALPHABET_INDEX_GUTTER_EXPANDED,
    AlphabetIndex,
    alphabetOrder,
    buildLetterIndex,
    resolveLetterIndex,
} from '@/components/members/alphabet-index';
import {
    DEFAULT_FILTERS,
    FilterSortSheet,
    type MemberFilters,
} from '@/components/members/filter-sort-sheet';
import { MemberCard, MemberCardSkeleton } from '@/components/members/member-card';
import { AppHeader } from '@/components/ui/app-header';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { useListEndHaptic } from '@/hooks/use-list-end-haptic';
import { useFloatingTabBarClearance } from '@/lib/floating-tab-bar';
import { fetchEnrichedMembers } from '@/lib/queries/gym-data';
import { useAppTheme } from '@/lib/theme-context';
import type { MemberWithMembership } from '@/types/members';

const STATUS_FILTERS = new Set(['active', 'expired', 'expiring', 'new', 'paused']);

const QUICK_CHIPS = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New' },
  { key: 'active', label: 'Active' },
  { key: 'expired', label: 'Expired' },
  { key: 'expiring', label: 'Expiring' },
  { key: 'paused', label: 'Paused' },
  { key: 'Morning', label: 'Morning' },
  { key: 'Evening', label: 'Evening' },
] as const;

/** Must match tabs `_layout` shift duration — FlatList laid out mid-animation gets wrong bottom inset on Android. */
const TAB_TRANSITION_MS = 300;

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
  const { colors } = useAppTheme();
  const params = useLocalSearchParams<{ status?: string | string[] }>();
  const [search, setSearch] = useState('');
  const [quickChip, setQuickChip] = useState<string>('all');
  const [draftFilters, setDraftFilters] = useState<MemberFilters>(DEFAULT_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<MemberFilters>(DEFAULT_FILTERS);
  const [sheetOpen, setSheetOpen] = useState(false);

  const statusParam = Array.isArray(params.status) ? params.status[0] : params.status;

  useEffect(() => {
    if (!statusParam || !STATUS_FILTERS.has(statusParam)) return;
    setQuickChip(statusParam);
    setAppliedFilters((prev) => ({
      ...prev,
      status: statusParam as MemberFilters['status'],
    }));
    setDraftFilters((prev) => ({
      ...prev,
      status: statusParam as MemberFilters['status'],
    }));
  }, [statusParam]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['members-enriched'],
    queryFn: fetchEnrichedMembers,
  });
  const [refreshing, setRefreshing] = useState(false);
  const [indexExpanded, setIndexExpanded] = useState(true);
  const [listReady, setListReady] = useState(false);
  const listRef = useRef<FlatList<MemberWithMembership>>(null);
  const onListEndHaptic = useListEndHaptic();
  const listBottomPad = useFloatingTabBarClearance();

  useFocusEffect(
    useCallback(() => {
      void refetch();
      if (listReady) return;
      const t = setTimeout(() => setListReady(true), TAB_TRANSITION_MS);
      return () => clearTimeout(t);
    }, [refetch, listReady])
  );

  async function onRefresh() {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }

  const filtered = useMemo(
    () => applyFilters(data ?? [], search, appliedFilters, quickChip),
    [data, search, appliedFilters, quickChip]
  );

  /** A-Z index only when the list is actually Name A-Z ordered. */
  const showAlphabetIndex = appliedFilters.sortBy === 'name' && filtered.length > 0;

  useEffect(() => {
    if (!showAlphabetIndex) setIndexExpanded(true);
  }, [showAlphabetIndex]);

  const { firstIndexByLetter, activeLetters, letterOrder } = useMemo(() => {
    if (!showAlphabetIndex) {
      return {
        firstIndexByLetter: new Map<string, number>(),
        activeLetters: new Set<string>(),
        letterOrder: alphabetOrder(false),
      };
    }
    const built = buildLetterIndex(filtered.map((m) => m.full_name));
    return {
      ...built,
      letterOrder: alphabetOrder(built.activeLetters.has('#')),
    };
  }, [filtered, showAlphabetIndex]);

  const scrollToLetter = useCallback(
    (letter: string) => {
      if (!showAlphabetIndex || filtered.length === 0) return;
      const index = resolveLetterIndex(letter, firstIndexByLetter, letterOrder);
      listRef.current?.scrollToIndex({
        index,
        animated: false,
        viewPosition: 0,
      });
    },
    [filtered.length, firstIndexByLetter, letterOrder, showAlphabetIndex]
  );

  const onScrollToIndexFailed = useCallback(
    (info: { index: number; averageItemLength: number }) => {
      listRef.current?.scrollToOffset({
        offset: Math.max(0, info.averageItemLength * info.index),
        animated: false,
      });
      requestAnimationFrame(() => {
        listRef.current?.scrollToIndex({
          index: info.index,
          animated: false,
          viewPosition: 0,
        });
      });
    },
    []
  );

  const filtersActive =
    appliedFilters.status !== 'all' ||
    appliedFilters.planMonths != null ||
    appliedFilters.batch !== 'all' ||
    appliedFilters.sortBy !== DEFAULT_FILTERS.sortBy;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <View className="px-4 pb-2">
        <AppHeader />
        <View
          style={{
            marginBottom: 12,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 30, color: colors.text }}>
            Members
          </Text>
          <View
            style={{
              minWidth: 28,
              height: 28,
              paddingHorizontal: 10,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: colors.elevated,
            }}
          >
            <Text
              style={{
                fontFamily: 'Poppins_600SemiBold',
                fontSize: 13,
                color: colors.muted,
                lineHeight: 16,
              }}
            >
              {filtered.length}
            </Text>
          </View>
        </View>

        <View className="mb-3 flex-row items-center gap-2">
          <View
            className="h-12 flex-1 flex-row items-center rounded-2xl px-3"
            style={{ backgroundColor: colors.card, overflow: 'hidden' }}
          >
            <Ionicons name="search" size={18} color={colors.muted} />
            <TextInput
              className="ml-2 flex-1 text-sm"
              style={{
                height: 48,
                fontFamily: 'Poppins_400Regular',
                color: colors.text,
                paddingVertical: 0,
                paddingHorizontal: 0,
                margin: 0,
                textAlignVertical: 'center',
                includeFontPadding: false,
              }}
              placeholder="Search by name or phone"
              placeholderTextColor={colors.muted}
              value={search}
              onChangeText={setSearch}
              scrollEnabled={false}
              multiline={false}
              numberOfLines={1}
              underlineColorAndroid="transparent"
            />
          </View>
          <PressableHighlight
            radius={24}
            style={{
              height: 48,
              width: 48,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: filtersActive ? colors.primaryMuted : colors.card,
            }}
            onPress={() => {
              setDraftFilters(appliedFilters);
              setSheetOpen(true);
            }}
          >
            <Ionicons
              name="options-outline"
              size={20}
              color={filtersActive ? colors.primary : colors.text}
            />
          </PressableHighlight>
        </View>

        <FlatList
          horizontal
          data={QUICK_CHIPS}
          keyExtractor={(item) => item.key}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingBottom: 4 }}
          renderItem={({ item }) => {
            const selected = quickChip === item.key;
            return (
              <PressableHighlight
                onPress={() => {
                  setQuickChip(item.key);
                  const status =
                    item.key === 'active' ||
                    item.key === 'expired' ||
                    item.key === 'expiring' ||
                    item.key === 'new' ||
                    item.key === 'paused'
                      ? item.key
                      : 'all';
                  setAppliedFilters((prev) => ({ ...prev, status }));
                  setDraftFilters((prev) => ({ ...prev, status }));
                }}
                radius={999}
                style={{
                  paddingHorizontal: 12,
                  paddingVertical: 5,
                  backgroundColor: selected ? colors.primary : colors.card,
                }}
              >
                <Text
                  style={{
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 12,
                    color: selected ? '#FFFFFF' : colors.text,
                  }}
                >
                  {item.label}
                </Text>
              </PressableHighlight>
            );
          }}
        />
      </View>

      {isLoading ? (
        <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <MemberCardSkeleton key={`sk-${i}`} />
          ))}
        </View>
      ) : error ? (
        <Pressable className="flex-1 items-center justify-center px-6" onPress={() => refetch()}>
          <Text
            style={{
              fontFamily: 'Poppins_500Medium',
              color: colors.primary,
              textAlign: 'center',
            }}
          >
            Couldn’t load members. Tap to retry.
          </Text>
        </Pressable>
      ) : !listReady ? (
        <View style={{ flex: 1, paddingHorizontal: 16, paddingBottom: listBottomPad }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <MemberCardSkeleton key={`wait-${i}`} />
          ))}
        </View>
      ) : (
        <View style={{ flex: 1 }}>
          <FlatList
            ref={listRef}
            style={{ flex: 1, backgroundColor: colors.bg }}
            data={filtered}
            extraData={listBottomPad}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{
              paddingLeft: 16,
              paddingRight: showAlphabetIndex
                ? 16 +
                  (indexExpanded
                    ? ALPHABET_INDEX_GUTTER_EXPANDED
                    : ALPHABET_INDEX_GUTTER_COLLAPSED)
                : 16,
              paddingBottom: listBottomPad + 75,
              gap: 10,
              flexGrow: 1,
            }}
            renderItem={({ item }) => <MemberCard member={item} />}
            onScroll={onListEndHaptic}
            scrollEventThrottle={16}
            onScrollToIndexFailed={onScrollToIndexFailed}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => void onRefresh()}
                tintColor={colors.primary}
                colors={[colors.primary]}
              />
            }
            ListFooterComponent={<View style={{ height: 8 }} />}
            ListEmptyComponent={
              <Text
                style={{
                  fontFamily: 'Poppins_400Regular',
                  color: colors.muted,
                  textAlign: 'center',
                  marginTop: 40,
                }}
              >
                No members match your filters
              </Text>
            }
          />
          {showAlphabetIndex ? (
            <AlphabetIndex
              activeLetters={activeLetters}
              onSelectLetter={scrollToLetter}
              onExpandedChange={setIndexExpanded}
            />
          ) : null}
        </View>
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
