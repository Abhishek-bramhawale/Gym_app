import { Ionicons } from '@expo/vector-icons';
import { zodResolver } from '@hookform/resolvers/zod';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useNavigation, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  const { colors, isDark } = useAppTheme();
  const showToast = useUiStore((s) => s.showToast);
  const allowLeaveRef = useRef(false);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const amountInputRef = useRef<TextInput>(null);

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

  // Intercept stack pop / iOS swipe-back
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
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
            if (action) navigation.dispatch(action);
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

  const inputBg = 'rounded-2xl bg-app-chip px-4 py-3.5 dark:bg-dark-elevated';

  return (
    <SafeAreaView className="flex-1 bg-app-bg dark:bg-dark-bg">
      <View className="flex-row items-center gap-3 px-4 pb-2 pt-1">
        <Pressable
          onPress={requestLeave}
          className="h-10 w-10 items-center justify-center rounded-xl bg-app-chip dark:bg-dark-elevated"
        >
          <Ionicons name="arrow-back" size={20} color={isDark ? '#FFF' : '#1A1A1A'} />
        </Pressable>
        <Text
          className="text-xl text-app-text dark:text-white"
          style={{ fontFamily: 'Poppins_700Bold' }}
        >
          Add Member
        </Text>
      </View>

      <KeyboardAwareScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingBottom: 28 }}
      >
        <StepIndicator step={step} onStepPress={(index) => void onStepPress(index)} />

        {step === 0 ? (
          <View className="items-center pt-4">
            <Pressable
              className="mb-6 h-56 w-56 items-center justify-center rounded-full"
              style={{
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
                <View className="h-52 w-52 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated">
                  <Ionicons name="person" size={64} color="#9CA3AF" />
                </View>
              )}
            </Pressable>
            <Text
              className="text-xl text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_700Bold' }}
            >
              Take profile photo
            </Text>
            <Text
              className="mt-1 text-sm text-app-muted dark:text-dark-muted"
              style={{ fontFamily: 'Poppins_400Regular' }}
            >
              {photoUri
                ? 'Tap photo to view · use buttons to change or remove'
                : 'Make sure the face is clearly visible'}
            </Text>

            <View className="mt-10 w-full flex-row items-end justify-between px-4">
              <Pressable className="items-center" onPress={onGallery}>
                <View className="h-14 w-14 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated">
                  <Ionicons name="images" size={22} color={isDark ? '#FFF' : '#1A1A1A'} />
                </View>
                <Text
                  className="mt-2 text-xs text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  {photoUri ? 'Change' : 'Gallery'}
                </Text>
              </Pressable>

              <Pressable className="items-center" onPress={onCapture}>
                <View
                  className="h-20 w-20 items-center justify-center rounded-full"
                  style={{ borderWidth: 4, borderColor: '#FFFFFF', backgroundColor: colors.primary }}
                >
                  <Ionicons name="camera" size={30} color="#FFFFFF" />
                </View>
                <Text
                  className="mt-2 text-xs text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_500Medium' }}
                >
                  {photoUri ? 'Retake' : 'Capture'}
                </Text>
              </Pressable>

              {photoUri ? (
                <Pressable className="items-center" onPress={() => setPhotoUri(null)}>
                  <View className="h-14 w-14 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated">
                    <Ionicons name="trash-outline" size={22} color={colors.primary} />
                  </View>
                  <Text
                    className="mt-2 text-xs text-app-text dark:text-white"
                    style={{ fontFamily: 'Poppins_500Medium' }}
                  >
                    Remove
                  </Text>
                </Pressable>
              ) : (
                <Pressable className="items-center" onPress={goDetails}>
                  <View className="h-14 w-14 items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated">
                    <Ionicons name="arrow-forward" size={22} color={isDark ? '#FFF' : '#1A1A1A'} />
                  </View>
                  <Text
                    className="mt-2 text-xs text-app-text dark:text-white"
                    style={{ fontFamily: 'Poppins_500Medium' }}
                  >
                    Skip
                  </Text>
                </Pressable>
              )}
            </View>

            {photoUri ? (
              <Pressable
                className="mt-8 w-full items-center rounded-full py-3.5"
                style={{ backgroundColor: colors.primary }}
                onPress={goDetails}
              >
                <Text className="text-base text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                  Next
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {step === 1 ? (
          <View>
            <View className="mb-5 items-center">
              <Pressable onPress={() => setStep(0)} className="relative">
                {photoUri ? (
                  <Image
                    source={{ uri: photoUri }}
                    style={{ width: 88, height: 88, borderRadius: 44 }}
                    contentFit="cover"
                  />
                ) : (
                  <View className="h-22 w-22 h-[88px] w-[88px] items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated">
                    <Ionicons name="person" size={36} color="#9CA3AF" />
                  </View>
                )}
                <View
                  className="absolute bottom-0 right-0 h-7 w-7 items-center justify-center rounded-full"
                  style={{ backgroundColor: colors.primary }}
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
                  className={`${inputBg} mb-1 text-base text-app-text dark:text-white`}
                  style={{ fontFamily: 'Poppins_400Regular' }}
                  placeholder="Full name"
                  placeholderTextColor="#9CA3AF"
                  value={value}
                  onChangeText={onChange}
                />
              )}
            />
            {form.formState.errors.full_name ? (
              <Text className="mb-3 text-xs" style={{ color: colors.primary }}>
                {form.formState.errors.full_name.message}
              </Text>
            ) : (
              <View className="mb-3" />
            )}

            <FieldLabel required>Phone Number</FieldLabel>
            <Controller
              control={form.control}
              name="phone"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  className={`${inputBg} mb-1 text-base text-app-text dark:text-white`}
                  style={{ fontFamily: 'Poppins_400Regular' }}
                  placeholder="10-digit phone"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  maxLength={10}
                  value={value}
                  onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 10))}
                />
              )}
            />
            {form.formState.errors.phone ? (
              <Text className="mb-3 text-xs" style={{ color: colors.primary }}>
                {form.formState.errors.phone.message}
              </Text>
            ) : (
              <View className="mb-3" />
            )}

            <View className="mb-2 flex-row items-center justify-between">
              <FieldLabel style={{ marginBottom: 0 }}>WhatsApp</FieldLabel>
              <Pressable
                className="flex-row items-center gap-2"
                onPress={() => {
                  const next = !sameAsPhone;
                  form.setValue('sameAsPhone', next);
                  if (next) form.setValue('whatsapp', phone);
                }}
              >
                <View
                  className={`h-5 w-5 items-center justify-center rounded ${
                    sameAsPhone ? '' : 'border border-app-muted'
                  }`}
                  style={sameAsPhone ? { backgroundColor: colors.primary } : undefined}
                >
                  {sameAsPhone ? <Ionicons name="checkmark" size={14} color="#FFF" /> : null}
                </View>
                <Text className="text-xs text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
                  Same as phone
                </Text>
              </Pressable>
            </View>
            <Controller
              control={form.control}
              name="whatsapp"
              render={({ field: { onChange, value } }) => (
                <TextInput
                  className={`${inputBg} mb-4 text-base text-app-text dark:text-white`}
                  style={{ fontFamily: 'Poppins_400Regular', opacity: sameAsPhone ? 0.55 : 1 }}
                  placeholder="WhatsApp number"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="number-pad"
                  maxLength={10}
                  editable={!sameAsPhone}
                  value={sameAsPhone ? phone : value}
                  onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 10))}
                />
              )}
            />

            <FieldLabel>Gender</FieldLabel>
            <View className="mb-4 flex-row gap-2">
              {(['Male', 'Female', 'Other'] as const).map((g) => {
                const selected = form.watch('gender') === g;
                return (
                  <Pressable
                    key={g}
                    onPress={() => form.setValue('gender', g)}
                    className="flex-1 items-center rounded-2xl bg-white py-3 dark:bg-dark-card"
                    style={{
                      position: 'relative',
                      overflow: 'visible',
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
                    <Text
                      className="text-app-text dark:text-white"
                      style={{ fontFamily: 'Poppins_500Medium' }}
                    >
                      {g}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <FieldLabel>Batch</FieldLabel>
            <View className="mb-4 flex-row gap-2">
              {(['Morning', 'Evening'] as const).map((b) => {
                const selected = form.watch('batch') === b;
                return (
                  <Pressable
                    key={b}
                    onPress={() => form.setValue('batch', b)}
                    className="flex-1 items-center rounded-2xl bg-white py-3.5 dark:bg-dark-card"
                    style={{
                      position: 'relative',
                      overflow: 'visible',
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
                    <Text
                      className="text-app-text dark:text-white"
                      style={{ fontFamily: 'Poppins_600SemiBold' }}
                    >
                      {b}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              className="mb-4 flex-row items-center justify-between rounded-2xl bg-app-chip px-4 py-4 dark:bg-dark-elevated"
              onPress={() => setMoreOpen((v) => !v)}
            >
              <Text className="text-sm text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                More details (Date of birth, Age, Address)
              </Text>
              <Ionicons
                name={moreOpen ? 'chevron-up' : 'chevron-down'}
                size={18}
                color="#9CA3AF"
              />
            </Pressable>

            {moreOpen ? (
              <View className="mb-2">
                <FieldLabel>Date of birth</FieldLabel>
                <Pressable
                  className={`${inputBg} mb-3 flex-row items-center justify-between`}
                  onPress={() => setShowDobPicker(true)}
                >
                  <Text className="text-base text-app-text dark:text-white" style={{ fontFamily: 'Poppins_400Regular' }}>
                    {form.watch('dob') ? formatDayMonth(form.watch('dob')!) : 'Select DOB'}
                  </Text>
                  <Ionicons name="calendar" size={18} color="#9CA3AF" />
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
                      className={`${inputBg} mb-3 text-base text-app-text dark:text-white`}
                      style={{ fontFamily: 'Poppins_400Regular' }}
                      placeholder="Address"
                      placeholderTextColor="#9CA3AF"
                      value={value ?? ''}
                      onChangeText={onChange}
                      multiline
                    />
                  )}
                />
              </View>
            ) : null}

            <Pressable
              className="mt-2 items-center rounded-full py-3.5"
              style={{ backgroundColor: colors.primary }}
              onPress={goPlan}
            >
              <Text className="text-base text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
                Next
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === 2 ? (
          <View>
            <View className="mb-5 flex-row items-center rounded-2xl bg-white p-3 dark:bg-dark-card">
              {photoUri ? (
                <Image
                  source={{ uri: photoUri }}
                  style={{ width: 52, height: 52, borderRadius: 26 }}
                  contentFit="cover"
                />
              ) : (
                <View className="h-[52px] w-[52px] items-center justify-center rounded-full bg-app-chip dark:bg-dark-elevated">
                  <Ionicons name="person" size={22} color="#9CA3AF" />
                </View>
              )}
              <View className="ml-3 flex-1">
                <Text
                  className="text-base text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_600SemiBold' }}
                >
                  {fullName || 'New member'}
                </Text>
                <View className="mt-1 self-start rounded-full px-2.5 py-1" style={{ backgroundColor: `${colors.statusNew}33` }}>
                  <Text className="text-[11px]" style={{ fontFamily: 'Poppins_500Medium', color: colors.statusNew }}>
                    New member
                  </Text>
                </View>
              </View>
            </View>

            <Text
              className="mb-3 text-lg text-app-text dark:text-white"
              style={{ fontFamily: 'Poppins_700Bold' }}
            >
              Select Plan
              <Text style={{ color: colors.primary }}> *</Text>
            </Text>

            {plansLoading ? (
              <ActivityIndicator color={colors.primary} />
            ) : plans.length === 0 ? (
              <Text
                className="mb-4 text-sm"
                style={{ fontFamily: 'Poppins_400Regular', color: colors.primary }}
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
                    className={`relative mb-3 rounded-2xl bg-white p-4 dark:bg-dark-card ${
                      selected ? 'border-2' : 'border border-transparent'
                    }`}
                    style={selected ? { borderColor: colors.primary } : undefined}
                  >
                    {selected ? (
                      <View
                        className="absolute -right-2 -top-2 h-7 w-7 items-center justify-center rounded-full"
                        style={{ backgroundColor: colors.primary }}
                      >
                        <Ionicons name="checkmark" size={16} color="#FFF" />
                      </View>
                    ) : null}
                    <View className="flex-row items-center justify-between">
                      <Text
                        className="text-base text-app-text dark:text-white"
                        style={{ fontFamily: 'Poppins_600SemiBold' }}
                      >
                        {plan.duration_months} Month{plan.duration_months > 1 ? 's' : ''}
                      </Text>
                      {selected ? (
                        <View className="flex-row items-center" style={{ gap: 4 }}>
                          <Text
                            className="text-base text-app-text dark:text-white"
                            style={{ fontFamily: 'Poppins_700Bold' }}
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
                        <Text
                          className="text-base text-app-text dark:text-white"
                          style={{ fontFamily: 'Poppins_700Bold' }}
                        >
                          {formatINR(price)}
                        </Text>
                      )}
                    </View>
                    {plan.duration_months === 1 ? (
                      <Text
                        className="mt-1 text-xs"
                        style={{ fontFamily: 'Poppins_400Regular', color: colors.primary }}
                      >
                        Popular • Best value
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })
            )}

            <View className="mb-4 flex-row items-center justify-between rounded-2xl bg-white px-4 py-3 dark:bg-dark-card">
              <View className="flex-row items-center gap-2">
                <Ionicons name="barbell" size={18} color={colors.primary} />
                <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                  With Trainer
                </Text>
              </View>
              <View className="flex-row items-center gap-3">
                {selectedPlan ? (
                  <Text className="text-sm text-app-muted dark:text-dark-muted">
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

            <View className="mb-4 flex-row gap-3">
              <View className="flex-1">
                <FieldLabel required>Joining date</FieldLabel>
                <Pressable
                  className={`${inputBg} flex-row items-center justify-between`}
                  onPress={() => setShowDatePicker(true)}
                >
                  <Text className="text-base text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                    {formatDayMonth(joiningDate)}
                  </Text>
                  <Ionicons name="calendar" size={18} color="#9CA3AF" />
                </Pressable>
              </View>
              <View className="flex-1">
                <FieldLabel>Valid upto</FieldLabel>
                <View className={`${inputBg}`}>
                  <Text className="text-base text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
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
              className="mb-3 flex-row items-center gap-3 rounded-2xl bg-white px-4 py-3 dark:bg-dark-card"
              onPress={() => setPaid((v) => !v)}
            >
              <View
                className={`h-5 w-5 items-center justify-center rounded ${
                  paid ? '' : 'border border-app-muted'
                }`}
                style={paid ? { backgroundColor: colors.primary } : undefined}
              >
                {paid ? <Ionicons name="checkmark" size={14} color="#FFF" /> : null}
              </View>
              <View className="flex-1">
                <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                  Paid
                </Text>
                <Text className="text-xs text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_400Regular' }}>
                  {paid
                    ? 'Creates a payment for the plan price now'
                    : 'Leave unchecked if they will pay later'}
                </Text>
              </View>
            </Pressable>

            {paid ? (
              <View className="mb-4">
                <FieldLabel>Payment mode</FieldLabel>
                <View className="flex-row gap-2">
                  {([
                    { key: 'upi' as const, label: 'UPI' },
                    { key: 'cash' as const, label: 'Cash' },
                  ]).map((opt) => {
                    const selected = paymentMode === opt.key;
                    return (
                      <Pressable
                        key={opt.key}
                        onPress={() => setPaymentMode(opt.key)}
                        className="flex-1 items-center rounded-2xl bg-white py-3 dark:bg-dark-card"
                        style={{
                          position: 'relative',
                          overflow: 'visible',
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
                        <Text
                          className="text-app-text dark:text-white"
                          style={{ fontFamily: 'Poppins_500Medium' }}
                        >
                          {opt.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View className="mb-4 rounded-2xl bg-white p-4 dark:bg-dark-card">
              <Text className="mb-3 text-xs uppercase text-app-muted dark:text-dark-muted" style={{ fontFamily: 'Poppins_500Medium' }}>
                Summary
              </Text>
              <View className="mb-2 flex-row justify-between">
                <Text className="text-app-muted dark:text-dark-muted">Plan</Text>
                <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                  {selectedPlan ? `${selectedPlan.duration_months} Months` : '—'}
                </Text>
              </View>
              <View className="mb-2 flex-row justify-between">
                <Text className="text-app-muted dark:text-dark-muted">Trainer</Text>
                <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                  {withTrainer ? 'Yes' : 'No'}
                </Text>
              </View>
              <View className="mb-2 flex-row justify-between">
                <Text className="text-app-muted dark:text-dark-muted">Valid upto</Text>
                <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                  {validUpto ? formatDayMonth(validUpto) : '—'}
                </Text>
              </View>
              <View className="mb-2 flex-row justify-between">
                <Text className="text-app-muted dark:text-dark-muted">Paid</Text>
                <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_500Medium' }}>
                  {paid ? 'Yes' : 'No'}
                </Text>
              </View>
              <View className="flex-row justify-between">
                <Text className="text-app-text dark:text-white" style={{ fontFamily: 'Poppins_700Bold' }}>
                  Amount
                </Text>
                <Text style={{ fontFamily: 'Poppins_700Bold', color: colors.primary }}>
                  {formatINR(chargeAmount)}
                </Text>
              </View>
              {!paid ? (
                <Text
                  className="mt-3 text-xs text-app-muted dark:text-dark-muted"
                  style={{ fontFamily: 'Poppins_400Regular' }}
                >
                  No payment is created yet. Add a payment later from the member profile.
                </Text>
              ) : null}
            </View>

            <View className="mb-5" />

            <Pressable
              className="items-center rounded-full py-3.5"
              style={{ backgroundColor: colors.primary }}
              onPress={onSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text className="text-base text-white" style={{ fontFamily: 'Poppins_600SemiBold' }}>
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
