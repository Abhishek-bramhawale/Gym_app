import { Image } from 'expo-image';
import { Text, View } from 'react-native';

type Props = {
  name: string;
  uri?: string | null;
  size?: number;
};

export function MemberAvatar({ name, uri, size = 48 }: Props) {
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

  return (
    <View
      className="items-center justify-center bg-app-chip dark:bg-dark-elevated"
      style={{ width: size, height: size, borderRadius: size / 2 }}
    >
      <Text
        className="text-app-text dark:text-white"
        style={{ fontFamily: 'Poppins_600SemiBold', fontSize: size * 0.32 }}
      >
        {initials || '?'}
      </Text>
    </View>
  );
}
