import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  const insets = useSafeAreaInsets();
  const router = useRouter();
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
    <Modal visible={open} animationType="slide" transparent onRequestClose={close}>
      <Pressable className="flex-1 justify-end bg-black/55" onPress={close}>
        <Pressable
          className="rounded-t-3xl bg-white px-5 pt-3 dark:bg-dark-card"
          style={{ paddingBottom: Math.max(insets.bottom, 20) }}
          onPress={(e) => e.stopPropagation()}
        >
          <View className="mb-3 items-center">
            <View className="h-1.5 w-12 rounded-full bg-app-border dark:bg-dark-border" />
          </View>
          <Text
            className="mb-5 text-center text-xl text-app-text dark:text-white"
            style={{ fontFamily: 'Poppins_700Bold' }}
          >
            Quick Actions
          </Text>

          {ACTIONS.map((action) => (
            <Pressable
              key={action.key}
              onPress={() => onAction(action.key)}
              className="mb-3 flex-row items-center rounded-2xl bg-app-bg px-3 py-3.5 dark:bg-dark-elevated"
            >
              <View className="h-12 w-12 items-center justify-center rounded-full bg-primary">
                <Ionicons name={action.icon} size={22} color="#FFFFFF" />
              </View>
              <View className="ml-3 flex-1">
                <Text
                  className="text-base text-app-text dark:text-white"
                  style={{ fontFamily: 'Poppins_600SemiBold' }}
                >
                  {action.title}
                </Text>
                <Text
                  className="mt-0.5 text-sm text-app-muted dark:text-dark-muted"
                  style={{ fontFamily: 'Poppins_400Regular' }}
                >
                  {action.subtitle}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#9CA3AF" />
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
