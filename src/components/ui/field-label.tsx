import { Text, type StyleProp, type TextStyle } from 'react-native';

import { useAppTheme } from '@/lib/theme-context';

type Props = {
  children: string;
  required?: boolean;
  /** Defaults to theme text color. */
  color?: string;
  style?: StyleProp<TextStyle>;
};

/** Form field title — required fields append a primary `*`. */
export function FieldLabel({ children, required, color, style }: Props) {
  const { colors } = useAppTheme();
  const labelColor = color ?? colors.text;

  return (
    <Text
      style={[
        {
          marginBottom: 8,
          fontFamily: 'Poppins_600SemiBold',
          fontSize: 13,
          letterSpacing: 0.2,
          color: labelColor,
        },
        style,
      ]}
    >
      {children}
      {required ? (
        <Text style={{ color: colors.primary, fontFamily: 'Poppins_600SemiBold' }}> *</Text>
      ) : null}
    </Text>
  );
}
