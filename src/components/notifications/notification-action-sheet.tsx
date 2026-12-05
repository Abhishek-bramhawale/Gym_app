import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';

import { DraggableBottomSheet } from '@/components/ui/draggable-bottom-sheet';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { openCall, openWhatsApp } from '@/lib/contact';
import { formatDayMonth } from '@/lib/ist';
import {
  type AppNotification,
  type NotificationType,
} from '@/lib/queries/notifications';
import {
  fillWhatsAppTemplate,
  loadWhatsAppTemplates,
} from '@/lib/settings-storage';
import { supabase } from '@/lib/supabase';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

type MemberContact = {
  id: string;
  full_name: string;
  phone: string | null;
  whatsapp: string | null;
  end_date: string | null;
  plan_name: string | null;
  duration_months: number | null;
};

type ActionDef = {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  subtitle: string;
  color: string;
  iconBg: string;
  onPress: () => void;
  disabled?: boolean;
};

async function fetchMemberContact(memberId: string): Promise<MemberContact | null> {
  const { data: member, error } = await supabase
    .from('members')
    .select('id, full_name, phone, whatsapp')
    .eq('id', memberId)
    .maybeSingle();

  if (error) throw error;
  if (!member) return null;

  const { data: payments } = await supabase
    .from('payments')
    .select('end_date, plan_name, duration_months, created_at')
    .eq('member_id', memberId)
    .order('created_at', { ascending: false })
    .limit(20);

  const list = payments ?? [];
  const latestByEnd =
    list
      .filter((p) => p.end_date)
      .sort((a, b) => String(b.end_date).localeCompare(String(a.end_date)))[0] ??
    list[0] ??
    null;

  return {
    id: member.id,
    full_name: member.full_name,
    phone: member.phone,
    whatsapp: member.whatsapp,
    end_date: latestByEnd?.end_date ?? null,
    plan_name: latestByEnd?.plan_name ?? null,
    duration_months: latestByEnd?.duration_months ?? null,
  };
}

function contactPhone(m: MemberContact): string | null {
  const raw = (m.whatsapp || m.phone || '').trim();
  return raw || null;
}

function planLabel(m: MemberContact): string {
  if (m.plan_name?.trim()) return m.plan_name.trim();
  if (m.duration_months) return `${m.duration_months} Months`;
  return 'membership';
}

function typeHeading(type: NotificationType): string {
  switch (type) {
    case 'birthday':
      return 'Birthday';
    case 'expired':
      return 'Membership expired';
    case 'expiring_today':
      return 'Expires today';
    case 'expiring_3d':
      return 'Expiring in 3 days';
    case 'expiring_7d':
      return 'Expiring in 7 days';
    case 'due_payment':
      return 'Payment notice';
    case 'backup_completed':
      return 'Database backup';
    default:
      return 'Notification';
  }
}

function isExpiryType(type: NotificationType | undefined): boolean {
  return (
    type === 'expired' ||
    type === 'expiring_today' ||
    type === 'expiring_3d' ||
    type === 'expiring_7d'
  );
}

type Props = {
  notification: AppNotification | null;
  visible: boolean;
  onClose: () => void;
};

export function NotificationActionSheet({ notification, visible, onClose }: Props) {
  const router = useRouter();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const memberId = notification?.member_id ?? null;

  const memberQuery = useQuery({
    queryKey: ['notification-action-member', memberId],
    queryFn: () => fetchMemberContact(memberId!),
    enabled: visible && !!memberId,
  });

  const templatesQuery = useQuery({
    queryKey: ['whatsapp-templates'],
    queryFn: loadWhatsAppTemplates,
    enabled: visible,
  });

  const member = memberQuery.data ?? null;
  const phone = member ? contactPhone(member) : null;
  const templates = templatesQuery.data;
  const loading = (memberId && memberQuery.isLoading) || templatesQuery.isLoading;
  const type = notification?.type;
  const name = member?.full_name ?? notification?.title ?? 'Member';

  async function sendWhatsApp(kind: 'birthday' | 'expiry') {
    if (!member || !phone || !templates) {
      showToast('No WhatsApp number on this member');
      return;
    }

    const vars = {
      name: member.full_name,
      date: member.end_date ? formatDayMonth(member.end_date) : '',
      amount: '',
      plan: planLabel(member),
    };

    const template = kind === 'birthday' ? templates.birthday : templates.expiry;

    try {
      await openWhatsApp(phone, fillWhatsAppTemplate(template, vars));
      onClose();
    } catch {
      showToast('Couldn’t open WhatsApp');
    }
  }

  async function callMember() {
    if (!member || !phone) {
      showToast('No phone number on this member');
      return;
    }
    try {
      await openCall(phone);
      onClose();
    } catch {
      showToast('Couldn’t start call');
    }
  }

  function goMember() {
    if (!memberId) return;
    onClose();
    router.push(`/member/${memberId}` as `/member/${string}`);
  }

  function goAddPayment() {
    if (!memberId) return;
    onClose();
    router.push({ pathname: '/add-payment', params: { memberId } });
  }

  const actions: ActionDef[] = [];

  if (type === 'birthday') {
    actions.push({
      key: 'wa-bday',
      icon: 'logo-whatsapp',
      label: 'Wish birthday on WhatsApp',
      subtitle: 'Opens chat with birthday message filled in',
      color: '#25D366',
      iconBg: '#E8F8EF',
      onPress: () => void sendWhatsApp('birthday'),
      disabled: !phone,
    });
  }

  if (isExpiryType(type)) {
    actions.push({
      key: 'wa-expiry',
      icon: 'logo-whatsapp',
      label: 'Send message on WhatsApp',
      subtitle: 'Opens chat with expiry message filled in',
      color: '#25D366',
      iconBg: '#E8F8EF',
      onPress: () => void sendWhatsApp('expiry'),
      disabled: !phone,
    });
  }

  if (memberId) {
    actions.push({
      key: 'call',
      icon: 'call',
      label: 'Call member',
      subtitle: 'Ring their saved phone number',
      color: colors.primary,
      iconBg: `${colors.primary}18`,
      onPress: () => void callMember(),
      disabled: !phone,
    });
  }

  if (memberId && (isExpiryType(type) || type === 'due_payment')) {
    actions.push({
      key: 'pay',
      icon: 'card',
      label: 'Add payment',
      subtitle: 'Add a new payment and update validity',
      color: '#2563EB',
      iconBg: '#DBEAFE',
      onPress: goAddPayment,
    });
  }

  if (memberId) {
    actions.push({
      key: 'member',
      icon: 'person',
      label: 'View member',
      subtitle: 'Open full member profile',
      color: colors.text,
      iconBg: colors.elevated,
      onPress: goMember,
    });
  }

  return (
    <DraggableBottomSheet visible={visible} onClose={onClose}>
      <Text
        style={{
          fontFamily: 'Poppins_700Bold',
          fontSize: 18,
          color: colors.text,
          marginBottom: 4,
        }}
      >
        {type ? typeHeading(type) : 'Notification'}
      </Text>
      <Text
        style={{
          fontFamily: 'Poppins_400Regular',
          fontSize: 13,
          color: colors.muted,
          marginBottom: 16,
        }}
        numberOfLines={2}
      >
        {notification?.body || name}
      </Text>

      {loading ? (
        <View style={{ paddingVertical: 28, alignItems: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <>
          {actions.map((action) => (
            <PressableHighlight
              key={action.key}
              onPress={action.onPress}
              disabled={action.disabled}
              radius={16}
              style={{
                marginBottom: 12,
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 12,
                paddingVertical: 14,
                backgroundColor: colors.elevated,
                opacity: action.disabled ? 0.45 : 1,
              }}
            >
              <View
                style={{
                  height: 48,
                  width: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 24,
                  backgroundColor: action.iconBg,
                }}
              >
                <Ionicons name={action.icon} size={22} color={action.color} />
              </View>
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text
                  style={{
                    fontFamily: 'Poppins_600SemiBold',
                    fontSize: 16,
                    color: colors.text,
                  }}
                >
                  {action.label}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 13,
                    color: colors.muted,
                    marginTop: 2,
                  }}
                >
                  {action.subtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </PressableHighlight>
          ))}

          {!memberId ? (
            <Text
              style={{
                paddingVertical: 12,
                fontFamily: 'Poppins_400Regular',
                fontSize: 13,
                color: colors.muted,
                textAlign: 'center',
              }}
            >
              No linked member for this notification.
            </Text>
          ) : null}

          {memberId && !phone ? (
            <Text
              style={{
                marginBottom: 8,
                fontFamily: 'Poppins_400Regular',
                fontSize: 12,
                color: colors.muted,
                textAlign: 'center',
              }}
            >
              Add a phone/WhatsApp number on the member profile to message them.
            </Text>
          ) : null}
        </>
      )}
    </DraggableBottomSheet>
  );
}
