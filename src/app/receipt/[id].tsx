import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  buildPaymentWhatsAppMessage,
  sharePaymentWhatsApp,
} from '@/components/member/payment-detail-sheet';
import { MemberAvatar } from '@/components/members/member-avatar';
import { DetailCardSkeleton } from '@/components/ui/skeleton';
import { formatINR } from '@/lib/format';
import { formatDayMonth } from '@/lib/ist';
import {
  deletePayment,
  fetchPaymentById,
} from '@/lib/queries/member-payments';
import { loadGymProfile } from '@/lib/settings-storage';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

const GYM_LOGO = require('@/assets/images/logo.png');

function periodLabel(durationMonths: number | null, planName: string | null) {
  if (planName) return planName;
  if (durationMonths && durationMonths > 0) {
    return `${durationMonths} Month${durationMonths > 1 ? 's' : ''}`;
  }
  return 'Membership';
}

function formatPhone(phone: string) {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return phone;
}

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const [gymName, setGymName] = useState('HI-FI FITNESS');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);

  useEffect(() => {
    void loadGymProfile().then((p) => {
      setGymName(p.gym_name);
      setLogoUrl(p.logo_url);
    });
  }, []);

  const { data, isLoading, error } = useQuery({
    queryKey: ['payment-detail', id],
    queryFn: () => fetchPaymentById(id),
    enabled: !!id,
  });

  const remove = useMutation({
    mutationFn: deletePayment,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['member-payments'] });
      await queryClient.invalidateQueries({ queryKey: ['member-detail'] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      await queryClient.invalidateQueries({ queryKey: ['payments-recent'] });
      showToast('Payment deleted');
      router.back();
    },
    onError: (e) => {
      showToast(e instanceof Error ? e.message : 'Delete failed');
    },
  });

  function confirmDelete() {
    Alert.alert(
      'Delete payment?',
      'This permanently removes this payment record.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => remove.mutate(id),
        },
      ]
    );
  }

  async function onShare() {
    if (!data) return;
    try {
      await Share.share({
        message: await buildPaymentWhatsAppMessage(data.member, data),
      });
    } catch {
      // user cancelled
    }
  }

  if (isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <DetailCardSkeleton />
      </SafeAreaView>
    );
  }

  if (error || !data) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.primary }}>
          Couldn’t load receipt
        </Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 12 }}>
          <Text style={{ fontFamily: 'Poppins_600SemiBold', color: colors.text }}>Go back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const receiptDate = data.payment_date
    ? formatDayMonth(data.payment_date)
    : formatDayMonth(data.created_at.slice(0, 10));
  const mode = data.payment_mode ? data.payment_mode.toUpperCase() : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingBottom: 8,
          gap: 12,
        }}
      >
        <Pressable
          onPress={() => router.back()}
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 12,
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={{ flex: 1, fontFamily: 'Poppins_700Bold', fontSize: 22, color: colors.text }}>
          Receipt
        </Text>
        <Pressable
          onPress={() =>
            router.push(
              `/add-payment?paymentId=${data.id}&memberId=${data.member.id}` as `/add-payment?paymentId=${string}&memberId=${string}`
            )
          }
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 12,
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="create-outline" size={20} color={colors.text} />
        </Pressable>
        <Pressable
          onPress={confirmDelete}
          disabled={remove.isPending}
          style={{
            height: 40,
            width: 40,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 12,
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="trash-outline" size={20} color={colors.primary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={{
            borderRadius: 20,
            backgroundColor: '#FFFFFF',
            overflow: 'hidden',
            marginTop: 8,
          }}
        >
          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
            <Image
              source={logoUrl ? { uri: logoUrl } : GYM_LOGO}
              style={{ width: 44, height: 44, borderRadius: 22 }}
              contentFit="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: '#1A1A1A' }}>
                {gymName}
              </Text>
              <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 11, color: '#6B7280' }}>
                Gym membership payment receipt
              </Text>
            </View>
          </View>

          {/* Banner */}
          <View
            style={{
              backgroundColor: colors.primary,
              paddingHorizontal: 16,
              paddingVertical: 10,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 12, color: '#FFFFFF' }}>
              PAYMENT RECEIPT
            </Text>
            <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 11, color: '#FFFFFF' }}>
              #{data.receipt_number || '—'} · {receiptDate}
            </Text>
          </View>

          {/* Body */}
          <View style={{ padding: 16, gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 }}>
              <MemberAvatar
                name={data.member.full_name}
                uri={data.member.photo_url}
                size={48}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 15, color: '#1A1A1A' }}
                  numberOfLines={1}
                >
                  {data.member.full_name}
                </Text>
                <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: '#6B7280' }}>
                  {formatPhone(data.member.phone)}
                </Text>
              </View>
            </View>

            <View style={{ height: 1, backgroundColor: '#E5E7EB', marginVertical: 2 }} />

            <InfoRow
              label="Period"
              value={periodLabel(data.duration_months, data.plan_name)}
            />
            <InfoRow
              label="Start"
              value={data.start_date ? formatDayMonth(data.start_date) : '—'}
            />
            <InfoRow
              label="Expiry"
              value={data.end_date ? formatDayMonth(data.end_date) : '—'}
            />

            <View style={{ height: 1, backgroundColor: '#E5E7EB', marginVertical: 6 }} />

            <InfoRow label="Amount" value={formatINR(data.final_amount || data.amount_paid)} />
            <InfoRow
              label="Paid"
              value={
                mode ? `${formatINR(data.amount_paid)} via ${mode}` : formatINR(data.amount_paid)
              }
            />
            {data.notes ? <InfoRow label="Note" value={data.notes} /> : null}
          </View>

          {/* Footer */}
          <View
            style={{
              borderTopWidth: 1,
              borderStyle: 'dashed',
              borderTopColor: '#E5E7EB',
              padding: 16,
              alignItems: 'center',
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="checkmark-circle" size={16} color="#9CA3AF" />
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 14, color: '#1A1A1A' }}>
                Thank you!
              </Text>
            </View>
            <Text
              style={{
                marginTop: 4,
                fontFamily: 'Poppins_400Regular',
                fontSize: 11,
                color: '#6B7280',
                textAlign: 'center',
              }}
            >
              We appreciate your payment. Please keep this receipt for your records.
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* Actions */}
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-evenly',
          paddingHorizontal: 16,
          paddingBottom: 12,
          paddingTop: 8,
        }}
      >
        <ActionCircle
          icon="share-outline"
          label="Share"
          bg={colors.elevated}
          color={colors.text}
          onPress={() => void onShare()}
        />
        <ActionCircle
          icon="logo-whatsapp"
          label="WhatsApp"
          bg={colors.elevated}
          color="#25D366"
          onPress={() => void sharePaymentWhatsApp(data.member, data)}
        />
        <ActionCircle
          icon="create-outline"
          label="Edit"
          bg={colors.elevated}
          color={colors.text}
          onPress={() =>
            router.push(
              `/add-payment?paymentId=${data.id}&memberId=${data.member.id}` as `/add-payment?paymentId=${string}&memberId=${string}`
            )
          }
        />
        <ActionCircle
          icon="trash-outline"
          label="Delete"
          bg={colors.elevated}
          color={colors.primary}
          onPress={confirmDelete}
        />
      </View>
    </SafeAreaView>
  );
}

function InfoRow({
  label,
  value,
  valueColor,
}: {
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 13, color: '#6B7280' }}>
        {label}
      </Text>
      <Text
        style={{
          flex: 1,
          fontFamily: 'Poppins_600SemiBold',
          fontSize: 13,
          color: valueColor ?? '#1A1A1A',
          textAlign: 'right',
        }}
      >
        {value}
      </Text>
    </View>
  );
}

function ActionCircle({
  icon,
  label,
  bg,
  color,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  bg: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={{ alignItems: 'center', width: 80 }}>
      <View
        style={{
          height: 56,
          width: 56,
          borderRadius: 28,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: bg,
        }}
      >
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text
        style={{
          marginTop: 8,
          fontFamily: 'Poppins_500Medium',
          fontSize: 12,
          color: color === '#FFFFFF' ? '#25D366' : color,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
