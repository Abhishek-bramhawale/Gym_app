import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
    ActivityIndicator,
    Alert,
    BackHandler,
    Platform,
    Pressable,
    Switch,
    Text,
    TextInput,
    View,
} from 'react-native';

import { KeyboardAwareScrollView } from '@/components/ui/keyboard-aware-scroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import { z } from 'zod';

import { SquareCameraModal } from '@/components/add-member/square-camera-modal';
import { StepIndicator } from '@/components/add-member/step-indicator';
import { ProfilePhotoViewer } from '@/components/member/profile-photo-viewer';
import { FieldLabel } from '@/components/ui/field-label';
import { UploadProgressDialog } from '@/components/ui/upload-progress-dialog';
import { useUploadProgress } from '@/hooks/use-upload-progress';
import { pickFromGallery } from '@/lib/image';
import { formatDayMonth, todayIST, toISODateLocal } from '@/lib/ist';
import { createMember } from '@/lib/queries/create-member';
import { createPaymentRecord, endDateFromStart } from '@/lib/queries/member-payments';
import { fetchActivePlans } from '@/lib/queries/plans';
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

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);
}

export default function AddMemberScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const queryClient = useQueryClient();
  const { colors } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const allowLeaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const amountInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showDobPicker, setShowDobPicker] = useState(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [withTrainer, setWithTrainer] = useState(false);
  const [amountPaid, setAmountPaid] = useState('');
  const [paid, setPaid] = useState(false);
  const [paymentMode, setPaymentMode] = useState<'upi' | 'cash'>('upi');
  const [saving, setSaving] = useState(false);
  const uploadProgress = useUploadProgress();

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
  const whatsapp = form.watch('whatsapp');
  const gender = form.watch('gender');
  const batch = form.watch('batch');
  const dob = form.watch('dob');
  const address = form.watch('address');

  const hasEnteredData = useMemo(() => {
    if (photoUri) return true;
    if ((fullName ?? '').trim()) return true;
    if ((phone ?? '').trim()) return true;
    if (!sameAsPhone && (whatsapp ?? '').trim()) return true;
    if (gender) return true;
    if (batch) return true;
    if (dob) return true;
    if ((address ?? '').trim()) return true;
    if (joiningDate && joiningDate !== todayIST()) return true;
    if (selectedPlanId) return true;
    if (withTrainer) return true;
    if (step > 0) return true; // moved past photo = treat as started
    return false;
  }, [
    photoUri,
    fullName,
    phone,
    sameAsPhone,
    whatsapp,
    gender,
    batch,
    dob,
    address,
    joiningDate,
    selectedPlanId,
    withTrainer,
    step,
  ]);

  // Keep ref in sync during render so back handlers always see latest dirty state
  dirtyRef.current = hasEnteredData;

  useEffect(() => {
    allowLeaveRef.current = false;
  }, []);

  const leaveScreen = useCallback(() => {
    allowLeaveRef.current = true;
    if (navigation.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }, [navigation, router]);

  const requestLeave = useCallback(() => {
    if (allowLeaveRef.current) {
      leaveScreen();
      return;
    }
    if (!dirtyRef.current) {
      leaveScreen();
      return;
    }
    Alert.alert('Discard member?', 'You have entered details. Leave without saving?', [
      { text: 'Keep editing', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => leaveScreen(),
      },
    ]);
  }, [leaveScreen]);

  // Intercept Android hardware back (header back uses requestLeave directly)
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (cameraOpen || photoViewerOpen) return false;
      requestLeave();
      return true;
    });
    return () => sub.remove();
  }, [cameraOpen, photoViewerOpen, requestLeave]);

  // Intercept stack pop / iOS swipe-back.
  // expo-router's typed nav omits stack `beforeRemove`; it's available at runtime.
  useEffect(() => {
    type BeforeRemoveEvent = {
      preventDefault: () => void;
      data?: { action?: object };
    };
    const nav = navigation as unknown as {
      addListener: (
        event: 'beforeRemove',
        cb: (e: BeforeRemoveEvent) => void
      ) => () => void;
      dispatch: (action: object) => void;
    };
    const unsubscribe = nav.addListener('beforeRemove', (e) => {
      if (allowLeaveRef.current) return;
      if (!dirtyRef.current) return;
      e.preventDefault();
      Alert.alert('Discard member?', 'You have entered details. Leave without saving?', [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            allowLeaveRef.current = true;
            const action = e.data?.action;
            if (action) nav.dispatch(action);
            else leaveScreen();
          },
        },
      ]);
    });
    return unsubscribe;
  }, [navigation, leaveScreen]);

  const { data: plans = [], isLoading: plansLoading } = useQuery({
    queryKey: ['plans-active'],
    queryFn: fetchActivePlans,
  });

  const selectedPlan: PlanRow | null = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? null,
    [plans, selectedPlanId]
  );

  const catalogPrice = selectedPlan
    ? withTrainer
      ? selectedPlan.price_with_trainer
      : selectedPlan.price_without_trainer
    : 0;
  const chargeAmount = Math.max(0, Number(amountPaid) || 0) || catalogPrice;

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

  async function goDetails() {
    setStep(1);
  }

  async function goPlan() {
    const ok = await form.trigger(['full_name', 'phone']);
    if (!ok) {
      setStep(1);
      return;
    }
    if (sameAsPhone) form.setValue('whatsapp', phone);
    setStep(2);
  }

  async function onStepPress(index: 0 | 1 | 2) {
    if (index === step) return;
    if (index === 0) {
      setStep(0);
      return;
    }
    if (index === 1) {
      setStep(1);
      return;
    }
    await goPlan();
  }

  async function onSave() {
    if (savingRef.current) return;
    if (!selectedPlan) {
      showToast('Select a plan');
      return;
    }

    const payAmount = Math.max(0, Number(amountPaid) || 0);
    if (paid && payAmount <= 0) {
      showToast('Enter amount paid');
      return;
    }

    const values = form.getValues();
    savingRef.current = true;
    setSaving(true);
    if (photoUri) {
      uploadProgress.begin({ subtitle: 'Uploading profile photo' });
    }
    try {
      const memberId = await createMember({
        full_name: values.full_name,
        phone: values.phone,
        whatsapp: values.sameAsPhone ? values.phone : values.whatsapp || values.phone,
        gender: values.gender,
        dob: values.dob,
        address: values.address?.trim() || null,
        batch: values.batch,
        joining_date: values.joining_date,
        photoUri,
        plan: selectedPlan,
        with_trainer: withTrainer,
        photoUpload: photoUri ? uploadProgress.uploadOptionsFor(0) : undefined,
      });

      if (paid) {
        await createPaymentRecord({
          member_id: memberId,
          plan: selectedPlan,
          with_trainer: withTrainer,
          start_date: values.joining_date,
          amount_paid: payAmount,
          payment_mode: paymentMode,
          payment_date: values.joining_date,
        });
      }

      await queryClient.invalidateQueries({ queryKey: ['members-enriched'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      allowLeaveRef.current = true;
      router.replace(`/member/${memberId}` as `/member/${string}`);
    } catch (e) {
      const message = e instanceof Error ? e.message : 'Could not save member';
      showToast(message);
    } finally {
      savingRef.current = false;
      setSaving(false);
      uploadProgress.end();
    }
  }

  const validUpto =
    selectedPlan && joiningDate
      ? endDateFromStart(joiningDate, selectedPlan.duration_months)
      : null;

  const fieldBg = {
    backgroundColor: colors.elevated,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
  } as const;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          paddingHorizontal: 16,
          paddingBottom: 8,
          paddingTop: 4,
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
        <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 20, color: colors.text }}>
          Add Member
        </Text>
      </View>

      <KeyboardAwareScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 28 }}
      >
        <StepIndicator step={step} onStepPress={(index) => void onStepPress(index)} />

        {step === 0 ? (
          <View style={{ alignItems: 'center', paddingTop: 16 }}>
            <Pressable
              style={{
                marginBottom: 24,
                height: 224,
                width: 224,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 112,
                borderWidth: 4,
                borderColor: colors.primary,
                shadowColor: colors.primary,
                shadowOpacity: 0.55,
                shadowRadius: 18,
              }}
              onPress={() => {
                if (photoUri) setPhotoViewerOpen(true);
              }}
              disabled={!photoUri}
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
              Take profile photo
            </Text>
            <Text
              style={{
                marginTop: 4,
                fontFamily: 'Poppins_400Regular',
                fontSize: 14,
                color: colors.muted,
              }}
            >
              {photoUri
                ? 'Tap photo to view · use buttons to change or remove'
                : 'Make sure the face is clearly visible'}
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
                    borderWidth: 4,
                    borderColor: '#FFFFFF',
                    backgroundColor: colors.primary,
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

              {photoUri ? (
                <Pressable style={{ alignItems: 'center' }} onPress={() => setPhotoUri(null)}>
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
              ) : (
                <Pressable style={{ alignItems: 'center' }} onPress={goDetails}>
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
                    <Ionicons name="arrow-forward" size={22} color={colors.text} />
                  </View>
                  <Text
                    style={{
                      marginTop: 8,
                      fontFamily: 'Poppins_500Medium',
                      fontSize: 12,
                      color: colors.text,
                    }}
                  >
                    Skip
                  </Text>
                </Pressable>
              )}
            </View>

            {photoUri ? (
              <Pressable
                style={{
                  marginTop: 32,
                  width: '100%',
                  alignItems: 'center',
                  borderRadius: 999,
                  paddingVertical: 14,
                  backgroundColor: colors.primary,
                }}
                onPress={goDetails}
              >
                <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#FFFFFF' }}>
                  Next
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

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
              <Text
                style={{
                  marginBottom: 12,
                  fontSize: 12,
                  color: colors.primary,
                  fontFamily: 'Poppins_400Regular',
                }}
              >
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
              <Text
                style={{
                  marginBottom: 12,
                  fontSize: 12,
                  color: colors.primary,
                  fontFamily: 'Poppins_400Regular',
                }}
              >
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
                More details (Date of birth, Age, Address)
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
              style={{
                marginTop: 8,
                alignItems: 'center',
                borderRadius: 999,
                paddingVertical: 14,
                backgroundColor: colors.primary,
              }}
              onPress={goPlan}
            >
              <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#FFFFFF' }}>
                Next
              </Text>
            </Pressable>
          </View>
        ) : null}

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
                  {fullName || 'New member'}
                </Text>
                <View
                  style={{
                    marginTop: 4,
                    alignSelf: 'flex-start',
                    borderRadius: 999,
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    backgroundColor: `${colors.statusNew}33`,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: 'Poppins_500Medium',
                      fontSize: 11,
                      color: colors.statusNew,
                    }}
                  >
                    New member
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
            ) : plans.length === 0 ? (
              <Text
                style={{
                  marginBottom: 16,
                  fontFamily: 'Poppins_400Regular',
                  fontSize: 14,
                  color: colors.primary,
                }}
              >
                No plans found. Run migration 010 to seed default plans.
              </Text>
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
                          <Text
                            style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: colors.text }}
                          >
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
                    {plan.duration_months === 1 ? (
                      <Text
                        style={{
                          marginTop: 4,
                          fontFamily: 'Poppins_400Regular',
                          fontSize: 12,
                          color: colors.primary,
                        }}
                      >
                        Popular • Best value
                      </Text>
                    ) : null}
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
                <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>With Trainer</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                {selectedPlan ? (
                  <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 14, color: colors.muted }}>
                    +{formatINR(selectedPlan.price_with_trainer - selectedPlan.price_without_trainer)}
                  </Text>
                ) : null}
                <Switch
                  value={withTrainer}
                  onValueChange={toggleTrainer}
                  trackColor={{ false: colors.elevated, true: colors.primary }}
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
                <View style={fieldBg}>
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
                  if (date) {
                    form.setValue('joining_date', toISODateLocal(date));
                  }
                }}
                onDismiss={() => setShowDatePicker(false)}
              />
            ) : null}

            <Pressable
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
              onPress={() => setPaid((v) => !v)}
            >
              <View
                style={{
                  height: 20,
                  width: 20,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 4,
                  backgroundColor: paid ? colors.primary : 'transparent',
                  borderWidth: paid ? 0 : 1,
                  borderColor: colors.muted,
                }}
              >
                {paid ? <Ionicons name="checkmark" size={14} color="#FFF" /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: 'Poppins_500Medium', color: colors.text }}>Paid</Text>
                <Text style={{ fontFamily: 'Poppins_400Regular', fontSize: 12, color: colors.muted }}>
                  {paid
                    ? 'Creates a payment for the plan price now'
                    : 'Leave unchecked if they will pay later'}
                </Text>
              </View>
            </Pressable>

            {paid ? (
              <View style={{ marginBottom: 16 }}>
                <FieldLabel>Payment mode</FieldLabel>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {(
                    [
                      { key: 'upi' as const, label: 'UPI' },
                      { key: 'cash' as const, label: 'Cash' },
                    ] as const
                  ).map((opt) => {
                    const selected = paymentMode === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => setPaymentMode(opt.key)}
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
                  fontSize: 12,
                  textTransform: 'uppercase',
                  color: colors.muted,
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
                  {paid ? 'Yes' : 'No'}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontFamily: 'Poppins_700Bold', color: colors.text }}>Amount</Text>
                <Text style={{ fontFamily: 'Poppins_700Bold', color: colors.primary }}>
                  {formatINR(chargeAmount)}
                </Text>
              </View>
              {!paid ? (
                <Text
                  style={{
                    marginTop: 12,
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 12,
                    color: colors.muted,
                  }}
                >
                  No payment is created yet. Add a payment later from the member profile.
                </Text>
              ) : null}
            </View>

            <View style={{ marginBottom: 20 }} />

            <Pressable
              style={{
                alignItems: 'center',
                borderRadius: 999,
                paddingVertical: 14,
                backgroundColor: colors.primary,
                opacity: saving ? 0.7 : 1,
              }}
              onPress={onSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: '#FFFFFF' }}>
                  Save Member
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
