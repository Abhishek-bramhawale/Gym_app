import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { ActivityIndicator, Alert, Platform, Pressable, Switch, Text, TextInput, View } from 'react-native';

import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { FieldLabel } from '@/components/ui/field-label';
import { FormPageSkeleton } from '@/components/ui/skeleton';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { SquareCameraModal } from '@/components/add-member/square-camera-modal';
import { StepIndicator } from '@/components/add-member/step-indicator';
import { ProfilePhotoViewer } from '@/components/member/profile-photo-viewer';
import { UploadProgressDialog } from '@/components/ui/upload-progress-dialog';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { formatINR } from '@/lib/format';
import { pickFromGallery } from '@/lib/image';
import { calendarDateFromTimestamp, formatDayMonth, todayIST, toISODateLocal } from '@/lib/ist';
import { fetchMemberDetail } from '@/lib/queries/member-detail';
import { createPaymentRecord, endDateFromStart } from '@/lib/queries/member-payments';
import { fetchActivePlans } from '@/lib/queries/plans';
import { updateMemberProfile } from '@/lib/queries/update-member';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';
import type { PlanRow } from '@/types/plans';

const detailsSchema = z.object({
  full_name: z.string().trim().min(1, 'Name is required'),
  phone: z
    .string()
    .trim()
    .regex(/^\d{10}$/, 'Phone must be exactly 10 digits'),
  whatsapp: z.string().trim(),
  sameAsPhone: z.boolean(),
  gender: z.enum(['Male', 'Female', 'Other']).nullable(),
  joining_date: z.string(),
  batch: z.enum(['Morning', 'Evening']).nullable(),
  dob: z.string().nullable(),
  address: z.string().nullable(),
});

type DetailsForm = z.infer<typeof detailsSchema>;

function digits10(value: string | null | undefined) {
  return (value ?? '').replace(/\D/g, '').slice(-10);
}

export default function EditMemberScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const allowLeaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const amountInputRef = useRef<TextInput>(null);

  const [step, setStep] = useState<0 | 1 | 2>(1);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [previousPhotoUrl, setPreviousPhotoUrl] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [withTrainer, setWithTrainer] = useState(false);
  const [amountPaid, setAmountPaid] = useState('0');
  const [isPaid, setIsPaid] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'upi' | 'cash'>('upi');
  const [saving, setSaving] = useState(false);
  const uploadProgress = useUploadProgress();
  const [hydrated, setHydrated] = useState(false);

  const form = useForm<DetailsForm>({
    resolver: zodResolver(detailsSchema),
    defaultValues: {
      full_name: '',
      phone: '',
      whatsapp: '',
      sameAsPhone: true,
      gender: null,
      joining_date: todayIST(),
      batch: null,
      dob: null,
      address: null,
    },
  });

  const sameAsPhone = form.watch('sameAsPhone');
  const phone = form.watch('phone');
  const joiningDate = form.watch('joining_date');
  const fullName = form.watch('full_name');
  const formDirty = form.formState.isDirty;

  const { data: member, isLoading: memberLoading } = useQuery({
    queryKey: ['member-detail', id],
    queryFn: () => fetchMemberDetail(id),
    enabled: !!id,
  });

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ['plans-active'],
    queryFn: fetchActivePlans,
  });

  useEffect(() => {
    if (!member || hydrated) return;

    const phoneDigits = digits10(member.phone);
    const waDigits = digits10(member.whatsapp);
    const same = !member.whatsapp || waDigits === phoneDigits;

    form.reset({
      full_name: member.full_name,
      phone: phoneDigits,
      whatsapp: same ? phoneDigits : waDigits,
      sameAsPhone: same,
      gender:
        member.gender === 'Male' || member.gender === 'Female' || member.gender === 'Other'
          ? member.gender
          : null,
      joining_date: member.joining_date ?? calendarDateFromTimestamp(member.created_at),
      batch:
        member.batch === 'Morning' || member.batch === 'Evening' ? member.batch : null,
      dob: member.dob,
      address: member.address,
    });

    setPhotoUri(member.photo_url);
    setPreviousPhotoUrl(member.photo_url);
    setWithTrainer(!!member.latest_payment?.with_trainer);
    setAmountPaid(String(Math.round(Number(member.latest_payment?.amount_paid ?? 0))));
    setIsPaid(!!member.latest_payment);
    setMoreOpen(!!(member.dob || member.address));
    setHydrated(true);
  }, [member, hydrated, form]);

  useEffect(() => {
    if (!member?.latest_payment || !plans.length || selectedPlanId) return;
    const match = plans.find(
      (p) => p.duration_months === member.latest_payment!.duration_months
    );
    if (match) setSelectedPlanId(match.id);
  }, [member, plans, selectedPlanId]);

  const originalPlanId = useMemo(() => {
    if (!member?.latest_payment || !plans.length) return null;
    return (
      plans.find((p) => p.duration_months === member.latest_payment!.duration_months)?.id ??
      null
    );
  }, [member, plans]);

  const hasUnsavedChanges = useMemo(() => {
    if (!hydrated || !member) return false;
    if (formDirty) return true;
    if ((photoUri ?? null) !== (member.photo_url ?? null)) return true;
    // Ignore brief null selectedPlanId while matching the existing plan after plans load
    if (
      selectedPlanId !== originalPlanId &&
      !(selectedPlanId === null && originalPlanId !== null)
    ) {
      return true;
    }
    if (withTrainer !== !!member.latest_payment?.with_trainer) return true;
    if (isPaid !== !!member.latest_payment) return true;
    const originalPaid = String(Math.round(Number(member.latest_payment?.amount_paid ?? 0)));
    if (isPaid && amountPaid !== originalPaid) return true;
    return false;
  }, [
    hydrated,
    member,
    formDirty,
    photoUri,
    selectedPlanId,
    originalPlanId,
    withTrainer,
    isPaid,
    amountPaid,
  ]);

  useEffect(() => {
    dirtyRef.current = hasUnsavedChanges;
  }, [hasUnsavedChanges]);

  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (allowLeaveRef.current || !dirtyRef.current) return;
      e.preventDefault();
      Alert.alert('Discard changes?', 'You have unsaved edits. Leave without saving?', [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            allowLeaveRef.current = true;
            navigation.dispatch(e.data.action);
          },
        },
      ]);
    });
    return unsubscribe;
  }, [navigation]);

  const selectedPlan: PlanRow | null = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? null,
    [plans, selectedPlanId]
  );

  const catalogPrice = selectedPlan
    ? withTrainer
      ? selectedPlan.price_with_trainer
      : selectedPlan.price_without_trainer
    : 0;
  const paid = Math.max(0, Number(amountPaid) || 0);
  const total = paid > 0 ? paid : catalogPrice;

  function applyCatalogAmount(plan: PlanRow, trainer: boolean) {
    const price = trainer ? plan.price_with_trainer : plan.price_without_trainer;
    setAmountPaid(String(Math.round(Number(price))));
  }

  function selectPlan(planId: string) {
    setSelectedPlanId(planId);
    const plan = plans.find((p) => p.id === planId);
    if (plan) applyCatalogAmount(plan, withTrainer);
  }

  function toggleTrainer(next: boolean) {
    setWithTrainer(next);
    if (selectedPlan) applyCatalogAmount(selectedPlan, next);
  }

  async function onGallery() {
    const uri = await pickFromGallery();
    if (uri) setPhotoUri(uri);
  }

  function onCapture() {
    setCameraOpen(true);
  }

  function goNextFromPhoto() {
    setStep(1);
  }

  async function goNextFromDetails() {
    const ok = await form.trigger(['full_name', 'phone']);
    if (!ok) return;
    if (sameAsPhone) form.setValue('whatsapp', phone);
    setStep(2);
  }

  async function onSave() {
    if (!id || savingRef.current) return;
    const ok = await form.trigger(['full_name', 'phone']);
    if (!ok) {
      setStep(1);
      showToast('Fix member details');
      return;
    }

    const values = form.getValues();
    const payAmount = paid || catalogPrice;
    if (isPaid && payAmount <= 0) {
      showToast('Enter amount paid');
      return;
    }

    const isLocalPhoto =
      !!photoUri &&
      (photoUri.startsWith('file:') ||
        photoUri.startsWith('content:') ||
        (!photoUri.startsWith('http://') && !photoUri.startsWith('https://')));
    savingRef.current = true;
    setSaving(true);
    if (isLocalPhoto) {
      uploadProgress.begin({ subtitle: 'Uploading profile photo' });
    }
    try {
      const latestPaymentId = member?.latest_payment?.id ?? null;

      await updateMemberProfile({
        id,
        full_name: values.full_name,
        phone: values.phone,
        whatsapp: values.sameAsPhone ? values.phone : values.whatsapp || values.phone,
        gender: values.gender,
        dob: values.dob,
        address: values.address?.trim() || null,
        batch: values.batch,
        joining_date: values.joining_date,
        photoUri,
        previousPhotoUrl,
        plan: selectedPlan,
        with_trainer: withTrainer,
        amount_paid: isPaid ? payAmount : 0,
        latestPaymentId,
        latestStartDate: member?.latest_payment?.start_date ?? values.joining_date,
        photoUpload: isLocalPhoto ? uploadProgress.uploadOptionsFor(0) : undefined,
      });

      if (isPaid && selectedPlan && !latestPaymentId) {
        await createPaymentRecord({
          member_id: id,
          plan: selectedPlan,
          with_trainer: withTrainer,
          start_date: values.joining_date,
          amount_paid: payAmount,
          payment_mode: paymentMode,
          payment_date: values.joining_date,
        });
      }

      await queryClient.invalidateQueries({ queryKey: ['member-detail', id] });
      await queryClient.invalidateQueries({ queryKey: ['member-payments', id] });
      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      showToast('Member updated');
      allowLeaveRef.current = true;
      router.back();
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not save changes');
    } finally {
      savingRef.current = false;
      setSaving(false);
      uploadProgress.end();
    }
  }

  function requestLeave() {
    if (step > 0) {
      setStep((step - 1) as 0 | 1 | 2);
      return;
    }
    router.back();
  }

  const fieldBg = {
    backgroundColor: colors.elevated,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  } as const;

  const validUpto =
    selectedPlan && joiningDate
      ? endDateFromStart(joiningDate, selectedPlan.duration_months)
      : null;

  if (memberLoading || !hydrated) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <FormPageSkeleton />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          paddingBottom: 8,
          paddingTop: 4,
          gap: 12,
        }}
      >
        <Pressable
          onPress={requestLeave}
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
        <Text
          style={{
            flex: 1,
            fontFamily: 'Poppins_700Bold',
            fontSize: 20,
            color: colors.text,
          }}
        >
          Edit Member
        </Text>
        {step !== 2 ? (
          <Pressable
            onPress={() => void onSave()}
            disabled={saving}
            style={{
              borderRadius: 999,
              backgroundColor: colors.primary,
              paddingHorizontal: 16,
              paddingVertical: 8,
              opacity: saving ? 0.7 : 1,
            }}
          >
            {saving ? (
              <ActivityIndicator color="#FFF" size="small" />
            ) : (
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 13, color: '#FFF' }}>
                Save
              </Text>
            )}
          </Pressable>
        ) : null}
      </View>

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
      >
        <StepIndicator step={step} onStepPress={(index) => setStep(index)} />

        {/* Step 0 — Photo */}
        {step === 0 ? (
          <View style={{ alignItems: 'center', paddingTop: 16 }}>
            <Pressable
              onPress={() => {
                if (photoUri) setPhotoViewerOpen(true);
              }}
              disabled={!photoUri}
              style={{
                marginBottom: 24,
                height: 224,
                width: 224,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 112,
                borderWidth: 4,
                borderColor: colors.primary,
              }}
            >
              {photoUri ? (
                <Image
                  source={{ uri: photoUri }}
                  style={{ width: 208, height: 208, borderRadius: 104 }}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={{
                    height: 208,
                    width: 208,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 104,
                    backgroundColor: colors.elevated,
                  }}
                >
                  <Ionicons name="person" size={64} color={colors.muted} />
                </View>
              )}
            </Pressable>

            <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 20, color: colors.text }}>
              Profile photo
            </Text>
            <Text
              style={{
                marginTop: 4,
                fontFamily: 'Poppins_400Regular',
                fontSize: 13,
                color: colors.muted,
              }}
            >
              {photoUri
                ? 'Tap photo to view · use buttons to change or remove'
                : 'Update or clear the member photo'}
            </Text>

            <View
              style={{
                marginTop: 40,
                width: '100%',
                flexDirection: 'row',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
                paddingHorizontal: 16,
              }}
            >
              <Pressable style={{ alignItems: 'center' }} onPress={onGallery}>
                <View
                  style={{
                    height: 56,
                    width: 56,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 28,
                    backgroundColor: colors.elevated,
                  }}
                >
                  <Ionicons name="images" size={22} color={colors.text} />
                </View>
                <Text
                  style={{
                    marginTop: 8,
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 12,
                    color: colors.text,
                  }}
                >
                  {photoUri ? 'Change' : 'Gallery'}
                </Text>
              </Pressable>

              <Pressable style={{ alignItems: 'center' }} onPress={onCapture}>
                <View
                  style={{
                    height: 80,
                    width: 80,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 40,
                    backgroundColor: colors.primary,
                    borderWidth: 4,
                    borderColor: '#FFFFFF',
                  }}
                >
                  <Ionicons name="camera" size={30} color="#FFFFFF" />
                </View>
                <Text
                  style={{
                    marginTop: 8,
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 12,
                    color: colors.text,
                  }}
                >
                  {photoUri ? 'Retake' : 'Capture'}
                </Text>
              </Pressable>

              <Pressable
                style={{ alignItems: 'center', opacity: photoUri ? 1 : 0.4 }}
                onPress={() => setPhotoUri(null)}
                disabled={!photoUri}
              >
                <View
                  style={{
                    height: 56,
                    width: 56,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 28,
                    backgroundColor: colors.elevated,
                  }}
                >
                  <Ionicons name="trash-outline" size={22} color={colors.primary} />
                </View>
                <Text
                  style={{
                    marginTop: 8,
                    fontFamily: 'Poppins_500Medium',
                    fontSize: 12,
                    color: colors.text,
                  }}
                >
                  Remove
                </Text>
              </Pressable>
            </View>

            <Pressable
              onPress={goNextFromPhoto}
              style={{
                marginTop: 32,
                width: '100%',
                alignItems: 'center',
                borderRadius: 999,
                backgroundColor: colors.primary,
                paddingVertical: 14,
              }}
            >
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#FFF' }}>
                Next
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Step 1 — Details */}
        {step === 1 ? (
          <View>
            <View style={{ marginBottom: 20, alignItems: 'center' }}>
              <Pressable onPress={() => setStep(0)} style={{ position: 'relative' }}>
                {photoUri ? (
                  <Image
                    source={{ uri: photoUri }}
                    style={{ width: 88, height: 88, borderRadius: 44 }}
                    contentFit="cover"
                  />
                ) : (
                  <View
                    style={{
                      height: 88,
                      width: 88,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: 44,
                      backgroundColor: colors.elevated,
                    }}
                  >
                    <Ionicons name="person" size={36} color={colors.muted} />
                  </View>
                )}
                <View
                  style={{
                    position: 'absolute',
                    bottom: 0,
                    right: 0,
                    height: 28,
                    width: 28,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 14,
                    backgroundColor: colors.primary,
                  }}
                >
                  <Ionicons name="pencil" size={12} color="#FFFFFF" />
                </View>
              </Pressable>
            </View>

            <FieldLabel required>Full Name</FieldLabel>
            <Controller
              control={form.control}
              name="full_name"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={{
                    ...fieldBg,
                    marginBottom: 4,
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 16,
                    color: colors.text,
                  }}
                  placeholder="Full name"
                  placeholderTextColor={colors.muted}
                  value={value}
                  onChangeText={onChange}
                />
              )}
            />
            {form.formState.errors.full_name ? (
              <Text style={{ marginBottom: 12, color: colors.primary, fontSize: 12 }}>
                {form.formState.errors.full_name.message}
              </Text>
            ) : (
              <View style={{ marginBottom: 12 }} />
            )}

            <FieldLabel required>Phone Number</FieldLabel>
            <Controller
              control={form.control}
              name="phone"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={{
                    ...fieldBg,
                    marginBottom: 4,
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 16,
                    color: colors.text,
                  }}
                  placeholder="10-digit phone"
                  placeholderTextColor={colors.muted}
                  keyboardType="number-pad"
                  maxLength={10}
                  value={value}
                  onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 10))}
                />
              )}
            />
            {form.formState.errors.phone ? (
              <Text style={{ marginBottom: 12, color: colors.primary, fontSize: 12 }}>
                {form.formState.errors.phone.message}
              </Text>
            ) : (
              <View style={{ marginBottom: 12 }} />
            )}

            <View
              style={{
                marginBottom: 8,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <FieldLabel style={{ marginBottom: 0 }}>WhatsApp</FieldLabel>
              <Pressable
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                onPress={() => {
                  const next = !sameAsPhone;
                  form.setValue('sameAsPhone', next);
                  if (next) form.setValue('whatsapp', phone);
                }}
              >
                <View
                  style={{
                    height: 20,
                    width: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 4,
                    backgroundColor: sameAsPhone ? colors.primary : 'transparent',
                    borderWidth: sameAsPhone ? 0 : 1,
                    borderColor: colors.muted,
                  }}
                >
                  {sameAsPhone ? <Ionicons name="checkmark" size={14} color="#FFF" /> : null}
                </View>
                <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: colors.muted }}>
                  Same as phone
                </Text>
              </Pressable>
            </View>
            <Controller
              control={form.control}
              name="whatsapp"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  style={{
                    ...fieldBg,
                    marginBottom: 16,
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 16,
                    color: colors.text,
                    opacity: sameAsPhone ? 0.55 : 1,
                  }}
                  placeholder="WhatsApp number"
                  placeholderTextColor={colors.muted}
                  keyboardType="number-pad"
                  maxLength={10}
                  editable={!sameAsPhone}
                  value={sameAsPhone ? phone : value}
                  onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 10))}
                />
              )}
            />

            <FieldLabel>Gender</FieldLabel>
            <View style={{ marginBottom: 16, flexDirection: 'row', gap: 8 }}>
              {(['Male', 'Female', 'Other'] as const).map((g) => {
                const selected = form.watch('gender') === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => form.setValue('gender', g)}
                    style={{
                      position: 'relative',
                      overflow: 'visible',
                      flex: 1,
                      alignItems: 'center',
                      borderRadius: 16,
                      paddingVertical: 12,
                      backgroundColor: colors.card,
                      borderWidth: selected ? 2 : 0,
                      borderColor: colors.primary,
                    }}
                  >
                    {selected ? (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          right: -8,
                          top: -8,
                          zIndex: 2,
                          height: 22,
                          width: 22,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: 11,
                          backgroundColor: colors.primary,
                        }}
                      >
                        <Ionicons name="checkmark" size={12} color="#FFF" />
                      </View>
                    ) : null}
                    <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>{g}</Text>
                  </Pressable>
                );
              })}
            </View>

            <FieldLabel>Batch</FieldLabel>
            <View style={{ marginBottom: 16, flexDirection: 'row', gap: 8 }}>
              {(['Morning', 'Evening'] as const).map((b) => {
                const selected = form.watch('batch') === b;
                return (
                  <Pressable
                    key={b}
                    onPress={() => form.setValue('batch', b)}
                    style={{
                      position: 'relative',
                      overflow: 'visible',
                      flex: 1,
                      alignItems: 'center',
                      borderRadius: 16,
                      paddingVertical: 14,
                      backgroundColor: colors.card,
                      borderWidth: selected ? 2 : 0,
                      borderColor: colors.primary,
                    }}
                  >
                    {selected ? (
                      <View
                        pointerEvents="none"
                        style={{
                          position: 'absolute',
                          right: -8,
                          top: -8,
                          zIndex: 2,
                          height: 22,
                          width: 22,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: 11,
                          backgroundColor: colors.primary,
                        }}
                      >
                        <Ionicons name="checkmark" size={12} color="#FFF" />
                      </View>
                    ) : null}
                    <Text style={{ fontFamily: 'Poppins_600SemiBold', color: colors.text }}>{b}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={{
                marginBottom: 16,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderRadius: 16,
                backgroundColor: colors.elevated,
                paddingHorizontal: 16,
                paddingVertical: 16,
              }}
              onPress={() => setMoreOpen((v) => !v)}
            >
              <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 13, color: colors.text }}>
                More details (Date of birth, Address)
              </Text>
              <Ionicons
                name={moreOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.muted}
              />
            </Pressable>

            {moreOpen ? (
              <View style={{ marginBottom: 8 }}>
                <FieldLabel>Date of birth</FieldLabel>
                <Pressable
                  style={{
                    ...fieldBg,
                    marginBottom: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                  onPress={() => setShowDobPicker(true)}
                >
                  <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 16, color: colors.text }}>
                    {form.watch('dob') ? formatDayMonth(form.watch('dob')!) : 'Select DOB'}
                  </Text>
                  <Ionicons name="calendar" size={18} color={colors.muted} />
                </Pressable>
                {showDobPicker ? (
                  <DateTimePicker
                    value={
                      form.watch('dob')
                        ? new Date(`${form.watch('dob')}T00:00:00`)
                        : new Date('2000-01-01T00:00:00')
                    }
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onValueChange={(_, date) => {
                      if (Platform.OS === 'android') setShowDobPicker(false);
                      if (date) form.setValue('dob', toISODateLocal(date));
                    }}
                    onDismiss={() => setShowDobPicker(false)}
                  />
                ) : null}

                <FieldLabel>Address</FieldLabel>
                <Controller
                  control={form.control}
                  name="address"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      style={{
                        ...fieldBg,
                        marginBottom: 12,
                        fontFamily: 'Poppins_400Regular',
                        fontSize: 16,
                        color: colors.text,
                        minHeight: 80,
                        textAlignVertical: 'top',
                      }}
                      placeholder="Address"
                      placeholderTextColor={colors.muted}
                      value={value ?? ''}
                      onChangeText={onChange}
                      multiline
                    />
                  )}
                />
              </View>
            ) : null}

            <Pressable
              onPress={() => void goNextFromDetails()}
              style={{
                marginTop: 8,
                alignItems: 'center',
                borderRadius: 999,
                backgroundColor: colors.primary,
                paddingVertical: 14,
              }}
            >
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#FFF' }}>
                Next
              </Text>
            </Pressable>
          </View>
        ) : null}

        {/* Step 2 — Plan */}
        {step === 2 ? (
          <View>
            <View
              style={{
                marginBottom: 20,
                flexDirection: 'row',
                alignItems: 'center',
                borderRadius: 16,
                backgroundColor: colors.card,
                padding: 12,
              }}
            >
              {photoUri ? (
                <Image
                  source={{ uri: photoUri }}
                  style={{ width: 52, height: 52, borderRadius: 26 }}
                  contentFit="cover"
                />
              ) : (
                <View
                  style={{
                    height: 52,
                    width: 52,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 26,
                    backgroundColor: colors.elevated,
                  }}
                >
                  <Ionicons name="person" size={22} color={colors.muted} />
                </View>
              )}
              <View style={{ marginLeft: 12, flex: 1 }}>
                <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: colors.text }}>
                  {fullName || 'Member'}
                </Text>
                <View
                  style={{
                    marginTop: 4,
                    alignSelf: 'flex-start',
                    borderRadius: 999,
                    backgroundColor: 'rgba(245,158,11,0.2)',
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                  }}
                >
                  <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 11, color: '#F59E0B' }}>
                    Editing member
                  </Text>
                </View>
              </View>
            </View>

            <Text
              style={{
                marginBottom: 12,
                fontFamily: 'Poppins_700Bold',
                fontSize: 18,
                color: colors.text,
              }}
            >
              Select Plan
              <Text style={{ color: colors.primary }}> *</Text>
            </Text>

            {plansLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : (
              plans.map((plan) => {
                const selected = selectedPlanId === plan.id;
                const price = withTrainer ? plan.price_with_trainer : plan.price_without_trainer;
                return (
                  <Pressable
                    key={plan.id}
                    onPress={() => selectPlan(plan.id)}
                    style={{
                      position: 'relative',
                      marginBottom: 12,
                      borderRadius: 16,
                      backgroundColor: colors.card,
                      padding: 16,
                      borderWidth: selected ? 2 : 0,
                      borderColor: colors.primary,
                    }}
                  >
                    {selected ? (
                      <View
                        style={{
                          position: 'absolute',
                          right: -8,
                          top: -8,
                          height: 28,
                          width: 28,
                          alignItems: 'center',
                          justifyContent: 'center',
                          borderRadius: 14,
                          backgroundColor: colors.primary,
                        }}
                      >
                        <Ionicons name="checkmark" size={16} color="#FFF" />
                      </View>
                    ) : null}
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: colors.text }}>
                        {plan.duration_months} Month{plan.duration_months > 1 ? 's' : ''}
                      </Text>
                      {selected ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: colors.text }}>
                            ₹
                          </Text>
                          <TextInput
                            ref={amountInputRef}
                            value={amountPaid}
                            onChangeText={setAmountPaid}
                            keyboardType="numeric"
                            placeholder={String(Math.round(Number(price)))}
                            placeholderTextColor={colors.muted}
                            onPressIn={(e) => e.stopPropagation?.()}
                            style={{
                              minWidth: 40,
                              maxWidth: 90,
                              paddingVertical: 0,
                              paddingHorizontal: 0,
                              margin: 0,
                              fontFamily: 'Poppins_700Bold',
                              fontSize: 16,
                              color: colors.text,
                              textAlign: 'left',
                            }}
                          />
                          <Pressable
                            hitSlop={10}
                            onPress={(e) => {
                              e.stopPropagation?.();
                              amountInputRef.current?.focus();
                            }}
                          >
                            <Ionicons name="pencil" size={15} color={colors.primary} />
                          </Pressable>
                        </View>
                      ) : (
                        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: colors.text }}>
                          {formatINR(price)}
                        </Text>
                      )}
                    </View>
                  </Pressable>
                );
              })
            )}

            <View
              style={{
                marginBottom: 16,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderRadius: 16,
                backgroundColor: colors.card,
                paddingHorizontal: 16,
                paddingVertical: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="barbell" size={18} color={colors.primary} />
                <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>
                  With Trainer
                </Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {selectedPlan ? (
                  <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 13, color: colors.muted }}>
                    +{formatINR(selectedPlan.price_with_trainer - selectedPlan.price_without_trainer)}
                  </Text>
                ) : null}
                <Switch
                  value={withTrainer}
                  onValueChange={toggleTrainer}
                  trackColor={{ false: '#3A3A3A', true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>

            <View style={{ marginBottom: 16, flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <FieldLabel required>Joining date</FieldLabel>
                <Pressable
                  style={{
                    ...fieldBg,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 16, color: colors.text }}>
                    {formatDayMonth(joiningDate)}
                  </Text>
                  <Ionicons name="calendar" size={18} color={colors.muted} />
                </Pressable>
              </View>
              <View style={{ flex: 1 }}>
                <FieldLabel>Valid upto</FieldLabel>
                <View style={{ ...fieldBg, justifyContent: 'center' }}>
                  <Text style={{ fontFamily: 'Poppins_500Medium', fontSize: 16, color: colors.text }}>
                    {validUpto ? formatDayMonth(validUpto) : '—'}
                  </Text>
                </View>
              </View>
            </View>
            {showDatePicker ? (
              <DateTimePicker
                value={new Date(`${joiningDate}T00:00:00`)}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onValueChange={(_, date) => {
                  if (Platform.OS === 'android') setShowDatePicker(false);
                  if (date) form.setValue('joining_date', toISODateLocal(date));
                }}
                onDismiss={() => setShowDatePicker(false)}
              />
            ) : null}

            <Pressable
              onPress={() => {
                setIsPaid((v) => {
                  const next = !v;
                  if (next && (!amountPaid || amountPaid === '0') && catalogPrice > 0) {
                    setAmountPaid(String(Math.round(catalogPrice)));
                  }
                  return next;
                });
              }}
              style={{
                marginBottom: 12,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                borderRadius: 16,
                backgroundColor: colors.card,
                paddingHorizontal: 16,
                paddingVertical: 12,
              }}
            >
              <View
                style={{
                  height: 20,
                  width: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 4,
                  backgroundColor: isPaid ? colors.primary : 'transparent',
                  borderWidth: isPaid ? 0 : 1,
                  borderColor: colors.muted,
                }}
              >
                {isPaid ? <Ionicons name="checkmark" size={14} color="#FFF" /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>Paid</Text>
                <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: colors.muted }}>
                  {isPaid
                    ? 'Payment recorded for this plan'
                    : 'Leave unchecked if they will pay later'}
                </Text>
              </View>
            </Pressable>

            {isPaid ? (
              <View style={{ marginBottom: 16 }}>
                <FieldLabel>Payment mode</FieldLabel>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {([
                    { key: 'upi' as const, label: 'UPI' },
                    { key: 'cash' as const, label: 'Cash' },
                  ]).map((opt) => {
                    const selected = paymentMode === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => setPaymentMode(opt.key)}
                        style={{
                          flex: 1,
                          position: 'relative',
                          overflow: 'visible',
                          alignItems: 'center',
                          borderRadius: 16,
                          paddingVertical: 12,
                          backgroundColor: colors.card,
                          borderWidth: selected ? 2 : 1,
                          borderColor: selected ? colors.primary : 'transparent',
                        }}
                      >
                        {selected ? (
                          <View
                            style={{
                              position: 'absolute',
                              right: -8,
                              top: -8,
                              zIndex: 2,
                              height: 22,
                              width: 22,
                              alignItems: 'center',
                              justifyContent: 'center',
                              borderRadius: 11,
                              backgroundColor: colors.primary,
                            }}
                          >
                            <Ionicons name="checkmark" size={12} color="#FFF" />
                          </View>
                        ) : null}
                        <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View
              style={{
                marginBottom: 16,
                borderRadius: 16,
                backgroundColor: colors.card,
                padding: 16,
              }}
            >
              <Text
                style={{
                  marginBottom: 12,
                  fontFamily: 'Poppins_500Medium',
                  fontSize: 11,
                  color: colors.muted,
                  textTransform: 'uppercase',
                }}
              >
                Summary
              </Text>
              <View style={{ marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.muted }}>Plan</Text>
                <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>
                  {selectedPlan ? `${selectedPlan.duration_months} Months` : '—'}
                </Text>
              </View>
              <View style={{ marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.muted }}>Trainer</Text>
                <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>
                  {withTrainer ? 'Yes' : 'No'}
                </Text>
              </View>
              <View style={{ marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.muted }}>Valid upto</Text>
                <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>
                  {validUpto ? formatDayMonth(validUpto) : '—'}
                </Text>
              </View>
              <View style={{ marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: colors.muted }}>Paid</Text>
                <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>
                  {isPaid ? 'Yes' : 'No'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: 'Poppins_700Bold', color: colors.text }}>Total</Text>
                <Text style={{ fontFamily: 'Poppins_700Bold', color: colors.primary }}>
                  {formatINR(total)}
                </Text>
              </View>
            </View>

            <View style={{ marginBottom: 20 }} />

            <Pressable
              onPress={() => void onSave()}
              disabled={saving}
              style={{
                alignItems: 'center',
                borderRadius: 999,
                backgroundColor: colors.primary,
                paddingVertical: 14,
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#FFF' }}>
                  Save
                </Text>
              )}
            </Pressable>
          </View>
        ) : null}
      </KeyboardAwareScrollView>

      <SquareCameraModal
        visible={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCaptured={(uri) => {
          setPhotoUri(uri);
          setCameraOpen(false);
        }}
      />

      <ProfilePhotoViewer
        visible={photoViewerOpen}
        uri={photoUri}
        onClose={() => setPhotoViewerOpen(false)}
        onReplace={(source) => {
          setPhotoViewerOpen(false);
          if (source === 'camera') setCameraOpen(true);
          else void onGallery();
        }}
        onRemove={() => {
          setPhotoUri(null);
          setPhotoViewerOpen(false);
        }}
      />

      <UploadProgressDialog
        progress={uploadProgress.progress}
        onCancel={uploadProgress.cancel}
      />
    </SafeAreaView>
  );
}

