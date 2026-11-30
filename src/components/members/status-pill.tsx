import { Text, View } from 'react-native';

import type { MemberStatus } from '@/types/members';

const STYLES: Record<Exclude<MemberStatus, 'none'>, { bg: string; text: string; label: string }> = {
  active: { bg: 'bg-status-active/20', text: 'text-status-active', label: 'Active' },
  expiring: { bg: 'bg-status-expiring/20', text: 'text-status-expiring', label: 'Expiring' },
  expired: { bg: 'bg-status-expired/20', text: 'text-status-expired', label: 'Expired' },
};

export function StatusPill({ status }: { status: MemberStatus }) {
  if (status === 'none') return null;
  const style = STYLES[status];
  return (
    <View className={`self-start rounded-full px-2.5 py-1 ${style.bg}`}>
      <Text className={`text-[11px] ${style.text}`} style={{ fontFamily: 'Poppins_600SemiBold' }}>
        {style.label}
      </Text>
    </View>
  );
}
