import { Text, View } from 'react-native';

import { useAppTheme } from '@/lib/theme-context';
import type { MemberStatus } from '@/types/members';

export function StatusPill({ status }: { status: MemberStatus }) {
  const { colors } = useAppTheme();
  if (status === 'none') return null;

  const map = {
    new: { color: colors.statusNew, label: 'New' },
    active: { color: colors.statusActive, label: 'Active' },
    expiring: { color: colors.statusExpiring, label: 'Expiring' },
    expired: { color: colors.statusExpired, label: 'Expired' },
    paused: { color: '#7C6FDC', label: 'Paused' },
  } as const;

  const style = map[status];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
        backgroundColor: `${style.color}33`,
      }}
    >
      <Text
        style={{
          fontFamily: 'Poppins_600SemiBold',
          fontSize: 11,
          color: style.color,
        }}
      >
        {style.label}
      </Text>
    </View>
  );
}
