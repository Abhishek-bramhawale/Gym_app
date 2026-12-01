import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Text, View, Pressable } from 'react-native';

import { DraggableBottomSheet } from '@/components/ui/draggable-bottom-sheet';
import { useAppTheme } from '@/lib/theme-context';
import { useUiStore } from '@/store/ui-store';

const ACTIONS = [
  {
    key: 'add',
    title: 'Add Member',
    subtitle: 'Create new member with photo',
    icon: 'person-add' as const,
  },
  {
    key: 'renew',
    title: 'Renew Membership',
    subtitle: 'Extend an existing plan',
    icon: 'refresh' as const,
  },
  {
    key: 'collect',
    title: 'Collect Payment',
    subtitle: 'Record due or partial payment',
    icon: 'cash' as const,
  },
] as const;

export function QuickActionsSheet() {
  const router = useRouter();
  const { colors } = useAppTheme();
  const open = useUiStore((s) => s.quickActionsOpen);
  const close = useUiStore((s) => s.closeQuickActions);
  const showToast = useUiStore((s) => s.showToast);

  function onAction(key: (typeof ACTIONS)[number]['key']) {
    if (key === 'add') {
      close();
      router.push('/add-member' as const);
      return;
    }
    showToast('Coming soon');
    close();
  }

  return (
    <DraggableBottomSheet visible={open} onClose={close}>
      <Text
        style={{
          fontFamily: 'Poppins_700Bold',
          fontSize: 20,
          color: colors.text,
          textAlign: 'center',
          marginBottom: 20,
        }}
      >
        Quick Actions
      </Text>

      {ACTIONS.map((action) => (
        <Pressable
          key={action.key}
          onPress={() => onAction(action.key)}
          style={{
            marginBottom: 12,
            flexDirection: 'row',
            alignItems: 'center',
            borderRadius: 16,
            paddingHorizontal: 12,
            paddingVertical: 14,
            backgroundColor: colors.elevated,
          }}
        >
          <View
            style={{
              height: 48,
              width: 48,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 24,
              backgroundColor: colors.primary,
            }}
          >
            <Ionicons name={action.icon} size={22} color="#FFFFFF" />
          </View>
          <View style={{ marginLeft: 12, flex: 1 }}>
            <Text
              style={{ fontFamily: 'Poppins_600SemiBold', fontSize: 16, color: colors.text }}
            >
              {action.title}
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
        </Pressable>
      ))}
    </DraggableBottomSheet>
  );
}
