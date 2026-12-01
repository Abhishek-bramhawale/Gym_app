import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Linking, Pressable, Text, View } from 'react-native';

import { DraggableBottomSheet } from '@/components/ui/draggable-bottom-sheet';
import { formatINR } from '@/lib/format';
import { formatDayMonth } from '@/lib/ist';
import type { MemberPayment } from '@/lib/queries/member-payments';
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

export function buildPaymentWhatsAppMessage(
  member: MemberLite,
  payment: MemberPayment
): string {
  const amount = formatINR(payment.amount_paid);
  const period =
    payment.start_date && payment.end_date
      ? `${formatDayMonth(payment.start_date)} → ${formatDayMonth(payment.end_date)}`
      : payment.end_date
        ? `Valid till ${formatDayMonth(payment.end_date)}`
        : '—';
  const date = payment.payment_date
    ? formatDayMonth(payment.payment_date)
    : formatDayMonth(payment.created_at.slice(0, 10));
  return `HI-FI FITNESS\nPayment received: ${amount}\nPeriod: ${period}\nDate: ${date}\nReceipt #${payment.receipt_number || '—'}`;
}

export function sharePaymentWhatsApp(member: MemberLite, payment: MemberPayment) {
  const phone = (member.whatsapp || member.phone).replace(/\D/g, '');
  const digits = phone.length === 10 ? `91${phone}` : phone;
  const msg = encodeURIComponent(buildPaymentWhatsAppMessage(member, payment));
  Linking.openURL(`https://wa.me/${digits}?text=${msg}`);
}

export function PaymentDetailSheet({ visible, payment, member, onClose, onDelete }: Props) {
  const router = useRouter();
  const { colors } = useAppTheme();

  if (!payment) return null;

  const validTill = payment.end_date ? formatDayMonth(payment.end_date) : '—';
  const due = Number(payment.due_amount ?? 0);

  function confirmDelete() {
    Alert.alert(
      'Delete payment?',
      'This permanently removes this payment record. Receipt number will not be reused.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            onDelete(payment.id);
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
            last={!payment.payment_mode && !payment.start_date && !payment.notes && due <= 0}
          />
          {payment.payment_mode ? (
            <Row
              label="Mode"
              value={payment.payment_mode.toUpperCase()}
              last={!payment.start_date && !payment.notes && due <= 0}
            />
          ) : null}
          {payment.start_date ? (
            <Row
              label="Start"
              value={formatDayMonth(payment.start_date)}
              last={!payment.notes && due <= 0}
            />
          ) : null}
          {payment.notes ? (
            <Row label="Note" value={payment.notes} last={due <= 0} />
          ) : null}
          {due > 0 ? (
            <Row label="Due" value={formatINR(due)} valueColor="#E0301E" last />
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
          <Pressable
            onPress={() => {
              onClose();
              router.push(`/receipt/${payment.id}` as `/receipt/${string}`);
            }}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              borderRadius: 999,
              borderWidth: 1.5,
              borderColor: colors.text,
              paddingVertical: 13,
            }}
          >
            <Ionicons name="document-text-outline" size={18} color={colors.text} />
            <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: colors.text }}>
              View Receipt
            </Text>
          </Pressable>

          <Pressable
            onPress={() => sharePaymentWhatsApp(member, payment)}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              borderRadius: 999,
              backgroundColor: '#25D366',
              paddingVertical: 13,
            }}
          >
            <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
            <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: '#FFFFFF' }}>
              WhatsApp
            </Text>
          </Pressable>
        </View>

        <Pressable
          onPress={confirmDelete}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            borderRadius: 999,
            backgroundColor: colors.elevated,
            paddingVertical: 13,
            marginBottom: 10,
          }}
        >
          <Ionicons name="trash-outline" size={18} color="#E0301E" />
          <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: '#E0301E' }}>
            Delete payment
          </Text>
        </Pressable>

        <Pressable
          onPress={onClose}
          style={{
            alignItems: 'center',
            borderRadius: 999,
            backgroundColor: colors.elevated,
            paddingVertical: 14,
          }}
        >
          <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: colors.muted }}>
            Done
          </Text>
        </Pressable>
      </View>
    </DraggableBottomSheet>
  );
}
