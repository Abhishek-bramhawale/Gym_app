import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className={`rounded-full px-4 py-2 ${selected ? 'bg-primary' : 'bg-app-chip dark:bg-dark-chip'}`}
    >
      <Text
        className={`text-sm ${selected ? 'text-white' : 'text-app-text dark:text-white'}`}
        style={{ fontFamily: 'Poppins_500Medium' }}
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
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable className="mb-3 flex-row items-center gap-3" onPress={onPress}>
      <View
        className={`h-5 w-5 items-center justify-center rounded-full border-2 ${
          selected ? 'border-primary' : 'border-app-muted dark:border-dark-muted'
        }`}
      >
        {selected ? <View className="h-2.5 w-2.5 rounded-full bg-primary" /> : null}
      </View>
      <Text
        className="text-base text-app-text dark:text-white"
        style={{ fontFamily: selected ? 'Poppins_600SemiBold' : 'Poppins_400Regular' }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function FilterSortSheet({ visible, value, onChange, onApply, onClose }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable className="flex-1 justify-end bg-black/50" onPress={onClose}>
        <Pressable
          className="max-h-[85%] rounded-t-3xl bg-white dark:bg-dark-card px-5 pt-3"
          style={{ paddingBottom: Math.max(insets.bottom, 16) }}
          onPress={(e) => e.stopPropagation()}
        >
          <View className="mb-4 items-center">
            <View className="h-1.5 w-12 rounded-full bg-app-border dark:bg-dark-border" />
          </View>

          <View className="mb-5 flex-row items-center justify-between">
            <Text
              className="text-xl text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_700Bold' }}
            >
              Filter & Sort
            </Text>
            <Pressable onPress={() => onChange({ ...DEFAULT_FILTERS })}>
              <Text className="text-base text-primary" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                Reset
              </Text>
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text
              className="mb-3 text-center text-sm text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_600SemiBold' }}
            >
              Status
            </Text>
            <View className="mb-5 flex-row flex-wrap justify-center gap-2">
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
                />
              ))}
            </View>

            <Text
              className="mb-3 text-center text-sm text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_600SemiBold' }}
            >
              Plan
            </Text>
            <View className="mb-5 flex-row flex-wrap justify-center gap-2">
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
                />
              ))}
            </View>

            <Text
              className="mb-3 text-center text-sm text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_600SemiBold' }}
            >
              Batch
            </Text>
            <View className="mb-5 flex-row flex-wrap justify-center gap-2">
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
                />
              ))}
            </View>

            <Text
              className="mb-3 text-sm text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_600SemiBold' }}
            >
              Sort by
            </Text>
            <RadioRow
              label="Name A-Z"
              selected={value.sortBy === 'name'}
              onPress={() => onChange({ ...value, sortBy: 'name' })}
            />
            <RadioRow
              label="Expiry date"
              selected={value.sortBy === 'expiry'}
              onPress={() => onChange({ ...value, sortBy: 'expiry' })}
            />
            <RadioRow
              label="Joining date"
              selected={value.sortBy === 'joining'}
              onPress={() => onChange({ ...value, sortBy: 'joining' })}
            />
          </ScrollView>

          <Pressable
            className="mt-4 items-center rounded-full bg-primary py-3.5"
            onPress={onApply}
          >
            <Text className="text-base text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
              Apply Filters
            </Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
