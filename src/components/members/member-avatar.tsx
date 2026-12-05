import { Image } from 'expo-image';
import { Text, View } from 'react-native';

import { useAppTheme } from '@/lib/theme-context';

type Props = {
  name: string;
  uri?: string | null;
  size?: number;
};

export function MemberAvatar({ name, uri, size = 48 }: Props) {
  const { colors } = useAppTheme();
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        contentFit="cover"
      />
    );
  }

  // Bordered empty state — stays readable when the row gets a gray press overlay
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.bg,
        borderWidth: 1.5,
        borderColor: colors.border,
      }}
    >
      <Text
        style={{
          fontFamily: 'Poppins_600SemiBold',
          fontSize: size * 0.32,
          color: colors.muted,
        }}
      >
        {initials || '?'}
      </Text>
    </View>
  );
}
