import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { PressableHighlight } from '@/components/ui/pressable-highlight';
import { useAppTheme } from '@/lib/theme-context';

const CARD_RADIUS = 24;

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg?: string;
  iconColor?: string;
  title: string;
  subtitle?: string;
  onPress: () => void;
  danger?: boolean;
  /** First row in a rounded card group — rounds top corners to match the card. */
  first?: boolean;
  last?: boolean;
};

export function SettingsRow({
  icon,
  iconBg,
  iconColor,
  title,
  subtitle,
  onPress,
  danger,
  first,
  last,
}: Props) {
  const { colors } = useAppTheme();
  return (
    <PressableHighlight
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
        ...(first
          ? { borderTopLeftRadius: CARD_RADIUS, borderTopRightRadius: CARD_RADIUS }
          : null),
        ...(last
          ? { borderBottomLeftRadius: CARD_RADIUS, borderBottomRightRadius: CARD_RADIUS }
          : null),
        // Solo row (first + last): full pill-card corners
        ...(first && last ? { borderRadius: CARD_RADIUS } : null),
      }}
    >
      <View
        style={{
          height: 36,
          width: 36,
          borderRadius: 18,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: iconBg ?? (danger ? colors.primary : colors.elevated),
        }}
      >
        <Ionicons name={icon} size={16} color={iconColor ?? '#FFFFFF'} />
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text
          style={{
            fontFamily: 'Poppins_600SemiBold',
            fontSize: 15,
            color: danger ? '#EF4444' : colors.text,
          }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            style={{
              fontFamily: 'Poppins_400Regular',
              fontSize: 12,
              color: colors.muted,
              marginTop: 2,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {!danger ? <Ionicons name="chevron-forward" size={18} color={colors.muted} /> : null}
    </PressableHighlight>
  );
}
