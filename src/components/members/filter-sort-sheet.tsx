import { Dimensions, Pressable, ScrollView, Text, View } from 'react-native';

import { DraggableBottomSheet } from '@/components/ui/draggable-bottom-sheet';
import { useAppTheme } from '@/lib/theme-context';

const FILTER_SCROLL_MAX = Dimensions.get('window').height * 0.55;

export type MemberFilters = {
  status: 'all' | 'active' | 'expired' | 'expiring';
  planMonths: number | null;
  batch: 'all' | 'Morning' | 'Evening';
  sortBy: 'name' | 'expiry' | 'joining';
};

export const DEFAULT_FILTERS: MemberFilters = {
  status: 'all',
  planMonths: null,
  batch: 'all',
  sortBy: 'name',
};

type Props = {
  visible: boolean;
  value: MemberFilters;
  onChange: (next: MemberFilters) => void;
  onApply: () => void;
  onClose: () => void;
};

function Chip({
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
    <Pressable
      onPress={onPress}
      style={{
        borderRadius: 999,
        paddingHorizontal: 16,
        paddingVertical: 8,
        backgroundColor: selected ? '#E0301E' : colors.elevated,
      }}
    >
      <Text
        style={{
          fontFamily: 'Poppins_500Medium',
          fontSize: 14,
          color: selected ? '#FFFFFF' : colors.text,
        }}
      >
        {label}
      </Text>
    </Pressable>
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
    <Pressable
      onPress={onPress}
      style={{ marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}
    >
      <View
        style={{
          height: 20,
          width: 20,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 10,
          borderWidth: 2,
          borderColor: selected ? '#E0301E' : colors.muted,
        }}
      >
        {selected ? (
          <View style={{ height: 10, width: 10, borderRadius: 5, backgroundColor: '#E0301E' }} />
        ) : null}
      </View>
      <Text
        style={{
          fontFamily: selected ? 'Poppins_600SemiBold' : 'Poppins_400Regular',
          fontSize: 16,
          color: colors.text,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function FilterSortSheet({ visible, value, onChange, onApply, onClose }: Props) {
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
        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 20, color: colors.text }}>
          Filter & Sort
        </Text>
        <Pressable onPress={() => onChange({ ...DEFAULT_FILTERS })}>
          <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#E0301E' }}>
            Reset
          </Text>
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ maxHeight: FILTER_SCROLL_MAX }}
        bounces={false}
      >
        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 14,
            color: colors.text,
            textAlign: 'center',
            marginBottom: 12,
          }}
        >
          Status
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
              ['active', 'Active'],
              ['expired', 'Expired'],
              ['expiring', 'Expiring'],
            ] as const
          ).map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              selected={value.status === key}
              onPress={() => onChange({ ...value, status: key })}
              colors={colors}
            />
          ))}
        </View>

        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 14,
            color: colors.text,
            textAlign: 'center',
            marginBottom: 12,
          }}
        >
          Plan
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
          {[1, 3, 6, 12].map((months) => (
            <Chip
              key={months}
              label={`${months} Month${months > 1 ? 's' : ''}`}
              selected={value.planMonths === months}
              onPress={() =>
                onChange({
                  ...value,
                  planMonths: value.planMonths === months ? null : months,
                })
              }
              colors={colors}
            />
          ))}
        </View>

        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 14,
            color: colors.text,
            textAlign: 'center',
            marginBottom: 12,
          }}
        >
          Batch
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
              ['Morning', 'Morning'],
              ['Evening', 'Evening'],
            ] as const
          ).map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              selected={value.batch === key}
              onPress={() =>
                onChange({
                  ...value,
                  batch: value.batch === key ? 'all' : key,
                })
              }
              colors={colors}
            />
          ))}
        </View>

        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 14,
            color: colors.text,
            marginBottom: 12,
          }}
        >
          Sort by
        </Text>
        <RadioRow
          label="Name A-Z"
          selected={value.sortBy === 'name'}
          onPress={() => onChange({ ...value, sortBy: 'name' })}
          colors={colors}
        />
        <RadioRow
          label="Expiry date"
          selected={value.sortBy === 'expiry'}
          onPress={() => onChange({ ...value, sortBy: 'expiry' })}
          colors={colors}
        />
        <RadioRow
          label="Joining date"
          selected={value.sortBy === 'joining'}
          onPress={() => onChange({ ...value, sortBy: 'joining' })}
          colors={colors}
        />
      </ScrollView>

      <Pressable
        onPress={onApply}
        style={{
          marginTop: 16,
          alignItems: 'center',
          borderRadius: 999,
          backgroundColor: '#E0301E',
          paddingVertical: 14,
        }}
      >
        <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#FFFFFF' }}>
          Apply Filters
        </Text>
      </Pressable>
    </DraggableBottomSheet>
  );
}
