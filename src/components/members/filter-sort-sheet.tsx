import { Dimensions, ScrollView, Text, View } from 'react-native';

import { DraggableBottomSheet } from '@/components/ui/draggable-bottom-sheet';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { useAppTheme } from '@/lib/theme-context';

const FILTER_SCROLL_MAX = Dimensions.get('window').height * 0.55;

export type MemberFilters = {
  status: 'all' | 'new' | 'active' | 'expired' | 'expiring' | 'paused';
  planMonths: number | null;
  batch: 'all' | 'Morning' | 'Evening';
  sortBy: 'name' | 'expiry' | 'joining';
};

export const DEFAULT_FILTERS: MemberFilters = {
  status: 'all',
  planMonths: null,
  batch: 'all',
  sortBy: 'joining',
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
        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 17, color: colors.text }}>
          Filter & Sort
        </Text>
        <PressableHighlight
          radius={8}
          onPress={() => onChange({ ...DEFAULT_FILTERS })}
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
          Status
        </Text>
        <View
          style={{
            marginBottom: 20,
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          {(
            [
              ['all', 'All'],
              ['new', 'New'],
              ['active', 'Active'],
              ['expired', 'Expired'],
              ['expiring', 'Expiring'],
              ['paused', 'Paused'],
            ] as const
          ).map(([key, label]) => (
            <Chip
              key={key}
              label={label}
              selected={value.status === key}
              onPress={() => onChange({ ...value, status: key })}
              colors={colors}
              compact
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
          Plan
        </Text>
        <View
          style={{
            marginBottom: 20,
            flexDirection: 'row',
            flexWrap: 'nowrap',
            justifyContent: 'space-between',
            gap: 6,
          }}
        >
          {[1, 3, 6, 12].map((months) => (
            <Chip
              key={months}
              label={`${months} Mo`}
              selected={value.planMonths === months}
              onPress={() =>
                onChange({
                  ...value,
                  planMonths: value.planMonths === months ? null : months,
                })
              }
              colors={colors}
              compact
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
            fontSize: 12,
            color: colors.text,
            marginBottom: 10,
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
