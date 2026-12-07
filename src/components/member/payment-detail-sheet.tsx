import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Linking, Text, View } from 'react-native';

import { DraggableBottomSheet } from '@/components/ui/draggable-bottom-sheet';
import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { formatINR } from '@/lib/format';
import { calendarDateFromTimestamp, formatDayMonth } from '@/lib/ist';
import type { MemberPayment } from '@/lib/queries/member-payments';
import { fillWhatsAppTemplate, loadWhatsAppTemplates } from '@/lib/settings-storage';
import { useAppTheme } from '@/lib/theme-context';

type MemberLite = {
  id: string;
  full_name: string;
  phone: string;
  whatsapp?: string | null;
};

type Props = {
  visible: boolean;
  payment: MemberPayment | null;
  member: MemberLite;
  onClose: () => void;
  onDelete: (paymentId: string) => void;
};

function Row({
  label,
  value,
  valueColor,
  last,
}: {
  label: string;
  value: string;
  valueColor?: string;
  last?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 14, color: colors.muted }}>
        {label}
      </Text>
      <Text
        style={{
          fontFamily: 'Poppins_600SemiBold',
          fontSize: 14,
          color: valueColor ?? colors.text,
          maxWidth: '60%',
          textAlign: 'right',
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function paymentPlanLabel(payment: MemberPayment): string {
  if (payment.plan_name) return payment.plan_name;
  if (payment.duration_months) {
    return `${payment.duration_months} Month${payment.duration_months > 1 ? 's' : ''}`;
  }
  if (payment.start_date && payment.end_date) {
    return `${formatDayMonth(payment.start_date)} → ${formatDayMonth(payment.end_date)}`;
  }
  if (payment.end_date) return `Valid till ${formatDayMonth(payment.end_date)}`;
  return 'Membership';
}

export async function buildPaymentWhatsAppMessage(
  member: MemberLite,
  payment: MemberPayment
): Promise<string> {
  const templates = await loadWhatsAppTemplates();
  const amount = formatINR(payment.amount_paid);
  const date = payment.payment_date
    ? formatDayMonth(payment.payment_date)
    : formatDayMonth(calendarDateFromTimestamp(payment.created_at));
  return fillWhatsAppTemplate(templates.receipt, {
    name: member.full_name,
    amount,
    plan: paymentPlanLabel(payment),
    date,
  });
}

export async function sharePaymentWhatsApp(member: MemberLite, payment: MemberPayment) {
  const phone = (member.whatsapp || member.phone).replace(/\D/g, '');
  const digits = phone.length === 10 ? `91${phone}` : phone;
  const msg = encodeURIComponent(await buildPaymentWhatsAppMessage(member, payment));
  await Linking.openURL(`https://wa.me/${digits}?text=${msg}`);
}

export function PaymentDetailSheet({ visible, payment, member, onClose, onDelete }: Props) {
  const router = useRouter();
  const { colors } = useAppTheme();

  if (!payment) return null;

  const validTill = payment.end_date ? formatDayMonth(payment.end_date) : '—';

  function confirmDelete() {
    const paymentId = payment.id;
    Alert.alert(
      'Delete payment?',
      'This permanently removes this payment record. Receipt number will not be reused.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDelete(paymentId);
            onClose();
          },
        },
      ]
    );
  }

  return (
    <DraggableBottomSheet visible={visible} onClose={onClose}>
      <View style={{ paddingBottom: 8 }}>
        <View
          style={{
            borderRadius: 16,
            backgroundColor: colors.elevated,
            paddingHorizontal: 16,
            marginBottom: 16,
          }}
        >
          <Row label="Amount paid" value={formatINR(payment.amount_paid)} />
          <Row label="Receipt #" value={`#${payment.receipt_number || '—'}`} />
          <Row
            label="Valid till"
            value={validTill}
            last={!payment.payment_mode && !payment.start_date && !payment.notes}
          />
          {payment.payment_mode ? (
            <Row
              label="Mode"
              value={payment.payment_mode.toUpperCase()}
              last={!payment.start_date && !payment.notes}
            />
          ) : null}
          {payment.start_date ? (
            <Row
              label="Start"
              value={formatDayMonth(payment.start_date)}
              last={!payment.notes}
            />
          ) : null}
          {payment.notes ? <Row label="Note" value={payment.notes} last /> : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
          <PressableHighlight
            onPress={() => {
              onClose();
              router.push(`/receipt/${payment.id}` as `/receipt/${string}`);
            }}
            radius={999}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              borderWidth: 1.5,
              borderColor: colors.text,
              paddingVertical: 13,
            }}
          >
            <Ionicons name="document-text-outline" size={18} color={colors.text} />
            <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: colors.text }}>
              View Receipt
            </Text>
          </PressableHighlight>

          <PressableHighlight
            onPress={() => void sharePaymentWhatsApp(member, payment)}
            radius={999}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: '#25D366',
              paddingVertical: 13,
            }}
          >
            <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
            <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: '#FFFFFF' }}>
              WhatsApp
            </Text>
          </PressableHighlight>
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
          <PressableHighlight
            onPress={() => {
              onClose();
              router.push(
                `/add-payment?paymentId=${payment.id}&memberId=${member.id}` as `/add-payment?paymentId=${string}&memberId=${string}`
              );
            }}
            radius={999}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: colors.elevated,
              paddingVertical: 13,
            }}
          >
            <Ionicons name="create-outline" size={18} color={colors.text} />
            <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: colors.text }}>
              Edit
            </Text>
          </PressableHighlight>

          <PressableHighlight
            onPress={confirmDelete}
            radius={999}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: colors.elevated,
              paddingVertical: 13,
            }}
          >
            <Ionicons name="trash-outline" size={18} color={colors.primary} />
            <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: colors.primary }}>
              Delete
            </Text>
          </PressableHighlight>
        </View>

        <PressableHighlight
          onPress={onClose}
          radius={999}
          style={{
            alignItems: 'center',
            backgroundColor: colors.elevated,
            paddingVertical: 14,
          }}
        >
          <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.muted }}>
            Done
          </Text>
        </PressableHighlight>
      </View>
    </DraggableBottomSheet>
  );
}
