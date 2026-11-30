import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { MemberAvatar } from '@/components/members/member-avatar';
import { StatusPill } from '@/components/members/status-pill';
import { openCall, openWhatsApp } from '@/lib/contact';
import { expiryCaption, planLabel } from '@/lib/member-status';
import { useAppTheme } from '@/lib/theme-context';
import type { MemberWithMembership } from '@/types/members';

type Props = {
  member: MemberWithMembership;
};

export function MemberCard({ member }: Props) {
  const router = useRouter();
  const { isDark } = useAppTheme();
  const showActions = member.status === 'active' || member.status === 'expiring';
  const showStatus =
    member.status === 'active' || member.status === 'expiring' || member.status === 'expired';

  return (
    <Pressable
      className="mb-3 flex-row items-center rounded-3xl bg-white p-3.5 dark:bg-dark-card"
      onPress={() => router.push(`/member/${member.id}` as `/member/${string}`)}
    >
      <MemberAvatar name={member.full_name} uri={member.photo_url} />
      <View className="ml-3 flex-1">
        <Text
          className="text-base text-app-text dark:text-white"
          style={{ fontFamily: 'Poppins_600SemiBold' }}
          numberOfLines={1}
        >
          {member.full_name}
        </Text>
        <Text
          className="mt-0.5 text-xs text-app-muted dark:text-dark-muted"
          style={{ fontFamily: 'Poppins_400Regular' }}
          numberOfLines={1}
        >
          {planLabel(member)}
        </Text>
        {showStatus ? (
          <View className="mt-2 gap-1">
            <StatusPill status={member.status} />
            <Text
              className="text-[11px] text-app-muted dark:text-dark-muted"
              style={{ fontFamily: 'Poppins_400Regular' }}
            >
              {expiryCaption(member)}
            </Text>
          </View>
        ) : null}
      </View>

      {showActions ? (
        <View className="ml-2 flex-row items-center gap-2">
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
          <Pressable
            className="h-10 w-10 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated"
            onPress={(e) => {
              e.stopPropagation?.();
              openCall(member.phone);
            }}
          >
            <Ionicons name="call" size={18} color={isDark ? '#FFFFFF' : '#1A1A1A'} />
          </Pressable>
        </View>
      ) : null}
    </Pressable>
  );
}
