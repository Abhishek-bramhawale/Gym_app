import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatINR } from '@/lib/format';
import { fetchActivePlans } from '@/lib/queries/plans';
import { useAppTheme } from '@/lib/theme-context';

export default function PlansPricingScreen() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['plans-active'],
    queryFn: fetchActivePlans,
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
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
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.elevated,
          }}
        >
          <Ionicons name="arrow-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={{ flex: 1, fontFamily: 'Poppins_700Bold', fontSize: 20, color: colors.text }}>
          Plans & Pricing
        </Text>
      </View>

      {isLoading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
          {plans.length === 0 ? (
            <Text
              style={{
                fontFamily: 'Poppins_400Regular',
                color: colors.muted,
                textAlign: 'center',
                marginTop: 40,
              }}
            >
              No active plans found
            </Text>
          ) : (
            plans.map((plan) => (
              <View
                key={plan.id}
                style={{
                  backgroundColor: colors.card,
                  borderRadius: 20,
                  padding: 16,
                  marginBottom: 12,
                }}
              >
                <Text style={{ fontFamily: 'Poppins_700Bold', fontSize: 16, color: colors.text }}>
                  {plan.name}
                </Text>
                <Text
                  style={{
                    fontFamily: 'Poppins_400Regular',
                    fontSize: 13,
                    color: colors.muted,
                    marginTop: 4,
                  }}
                >
                  {plan.duration_months} month{plan.duration_months > 1 ? 's' : ''}
                </Text>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    marginTop: 14,
                  }}
                >
                  <View>
                    <Text
                      style={{
                        fontFamily: 'Poppins_400Regular',
                        fontSize: 11,
                        color: colors.muted,
                      }}
                    >
                      Without trainer
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Poppins_600SemiBold',
                        fontSize: 15,
                        color: colors.text,
                        marginTop: 2,
                      }}
                    >
                      {formatINR(plan.price_without_trainer)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text
                      style={{
                        fontFamily: 'Poppins_400Regular',
                        fontSize: 11,
                        color: colors.muted,
                      }}
                    >
                      With trainer
                    </Text>
                    <Text
                      style={{
                        fontFamily: 'Poppins_600SemiBold',
                        fontSize: 15,
                        color: colors.primary,
                        marginTop: 2,
                      }}
                    >
                      {formatINR(plan.price_with_trainer)}
                    </Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
