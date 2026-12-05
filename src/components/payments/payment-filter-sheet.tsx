import { Dimensions, ScrollView, Text, View } from 'react-native';

import { DraggableBottomSheet } from '@/components/ui/draggable-bottom-sheet';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { useAppTheme } from '@/lib/theme-context';

const FILTER_SCROLL_MAX = Dimensions.get('window').height * 0.55;

export type PaymentDateRange = 'all' | 'this_month' | 'last_30' | 'last_90';
export type PaymentModeFilter = 'all' | 'cash' | 'upi';
export type PaymentSortBy = 'newest' | 'oldest' | 'amount_high' | 'amount_low';

/** YYYY-MM when filtering a specific calendar month */
export type PaymentFilters = {
  mode: PaymentModeFilter;
  dateRange: PaymentDateRange;
  monthKey: string | null;
  sortBy: PaymentSortBy;
};

export const DEFAULT_PAYMENT_FILTERS: PaymentFilters = {
  mode: 'all',
  dateRange: 'all',
  monthKey: null,
  sortBy: 'newest',
};

export type MonthOption = { key: string; label: string };

type Props = {
  visible: boolean;
  value: PaymentFilters;
  months: MonthOption[];
  onChange: (next: PaymentFilters) => void;
  onApply: () => void;
  onClose: () => void;
};

function Chip({
  label,
  selected,
  onPress,
  colors,
  compact,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
  compact?: boolean;
}) {
  return (
    <PressableHighlight
      onPress={onPress}
      radius={999}
      style={{
        paddingHorizontal: compact ? 8 : 12,
        paddingVertical: 6,
        backgroundColor: selected ? colors.primary : colors.elevated,
        flex: compact ? 1 : undefined,
        alignItems: 'center',
      }}
    >
      <Text
        style={{
          fontFamily: 'Poppins_500Medium',
          fontSize: compact ? 11 : 12,
          color: selected ? '#FFFFFF' : colors.text,
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableHighlight>
  );
}

function RadioRow({
  label,
  selected,
  onPress,
  colors,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useAppTheme>['colors'];
}) {
  return (
    <PressableHighlight
      onPress={onPress}
      style={{
        marginBottom: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        borderRadius: 10,
        overflow: 'hidden',
        paddingVertical: 4,
        paddingHorizontal: 2,
      }}
    >
      <View
        style={{
          height: 18,
          width: 18,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 9,
          borderWidth: 2,
          borderColor: selected ? colors.primary : colors.muted,
        }}
      >
        {selected ? (
          <View style={{ height: 8, width: 8, borderRadius: 4, backgroundColor: colors.primary }} />
        ) : null}
      </View>
      <Text
        style={{
          fontFamily: selected ? 'Poppins_600SemiBold' : 'Poppins_400Regular',
          fontSize: 13,
          color: colors.text,
        }}
      >
        {label}
      </Text>
    </PressableHighlight>
  );
}

export function PaymentFilterSheet({
  visible,
  value,
  months,
  onChange,
  onApply,
  onClose,
}: Props) {
  const { colors } = useAppTheme();

  return (
    <DraggableBottomSheet visible={visible} onClose={onClose}>
      <View
        style={{
          marginBottom: 16,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 17, color: colors.text }}>
          Filter & Sort
        </Text>
        <PressableHighlight
          radius={8}
          onPress={() => onChange({ ...DEFAULT_PAYMENT_FILTERS })}
          style={{ paddingHorizontal: 8, paddingVertical: 4 }}
        >
          <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 13, color: colors.primary }}>
            Reset
          </Text>
        </PressableHighlight>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: FILTER_SCROLL_MAX }}
        bounces={false}
      >
        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 12,
            color: colors.text,
            textAlign: 'center',
            marginBottom: 10,
          }}
        >
          Payment mode
        </Text>
        <View
          style={{
            marginBottom: 20,
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          {(
            [
              ['all', 'All'],
              ['cash', 'Cash'],
              ['upi', 'UPI'],
            ] as const
          ).map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              selected={value.mode === key}
              onPress={() => onChange({ ...value, mode: key })}
              colors={colors}
            />
          ))}
        </View>

        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 12,
            color: colors.text,
            textAlign: 'center',
            marginBottom: 10,
          }}
        >
          Date range
        </Text>
        <View
          style={{
            marginBottom: 16,
            flexDirection: 'row',
            flexWrap: 'nowrap',
            justifyContent: 'space-between',
            gap: 6,
          }}
        >
          {(
            [
              ['all', 'All'],
              ['this_month', 'Month'],
              ['last_30', '30d'],
              ['last_90', '90d'],
            ] as const
          ).map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              selected={value.monthKey == null && value.dateRange === key}
              onPress={() => onChange({ ...value, dateRange: key, monthKey: null })}
              colors={colors}
              compact
            />
          ))}
        </View>

        {months.length > 0 ? (
          <>
            <Text
              style={{
                fontFamily: 'Poppins_600SemiBold',
                fontSize: 12,
                color: colors.text,
                textAlign: 'center',
                marginBottom: 10,
              }}
            >
              By month
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 8, paddingBottom: 4, marginBottom: 16 }}
            >
              {months.map((m) => (
                <Chip
                  key={m.key}
                  label={m.label}
                  selected={value.monthKey === m.key}
                  onPress={() =>
                    onChange({
                      ...value,
                      monthKey: value.monthKey === m.key ? null : m.key,
                      dateRange: 'all',
                    })
                  }
                  colors={colors}
                />
              ))}
            </ScrollView>
          </>
        ) : null}

        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 12,
            color: colors.text,
            marginBottom: 10,
          }}
        >
          Sort by
        </Text>
        <RadioRow
          label="Newest first"
          selected={value.sortBy === 'newest'}
          onPress={() => onChange({ ...value, sortBy: 'newest' })}
          colors={colors}
        />
        <RadioRow
          label="Oldest first"
          selected={value.sortBy === 'oldest'}
          onPress={() => onChange({ ...value, sortBy: 'oldest' })}
          colors={colors}
        />
        <RadioRow
          label="Amount high → low"
          selected={value.sortBy === 'amount_high'}
          onPress={() => onChange({ ...value, sortBy: 'amount_high' })}
          colors={colors}
        />
        <RadioRow
          label="Amount low → high"
          selected={value.sortBy === 'amount_low'}
          onPress={() => onChange({ ...value, sortBy: 'amount_low' })}
          colors={colors}
        />
      </ScrollView>

      <PressableHighlight
        radius={999}
        onPress={onApply}
        style={{
          marginTop: 14,
          alignItems: 'center',
          backgroundColor: colors.primary,
          paddingVertical: 12,
        }}
      >
        <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: '#FFFFFF' }}>
          Apply Filters
        </Text>
      </PressableHighlight>
    </DraggableBottomSheet>
  );
}
