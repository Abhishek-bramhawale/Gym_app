import type { ReactNode } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { useAppTheme } from '@/lib/theme-context';

type Props = Omit<PressableProps, 'style' | 'android_ripple' | 'children'> & {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  className?: string;
  /** Corner radius — use size/2 for circular icon buttons. */
  radius?: number;
};

const SHELL_KEYS = [
  'margin',
  'marginTop',
  'marginRight',
  'marginBottom',
  'marginLeft',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'width',
  'height',
  'minWidth',
  'maxWidth',
  'minHeight',
  'maxHeight',
  'position',
  'top',
  'right',
  'bottom',
  'left',
  'zIndex',
] as const;

function pick(flat: ViewStyle, keys: readonly string[]): ViewStyle {
  const out: ViewStyle = {};
  for (const key of keys) {
    const value = (flat as Record<string, unknown>)[key];
    if (value !== undefined) (out as Record<string, unknown>)[key] = value;
  }
  return out;
}

function omit(flat: ViewStyle, keys: readonly string[]): ViewStyle {
  const out: ViewStyle = { ...flat };
  for (const key of keys) delete (out as Record<string, unknown>)[key];
  return out;
}

/**
 * Android ripple clipped to rounded/circular shape via an outer overflow shell.
 * Inner Pressable always fills the shell so content is never half-cropped.
 */
export function PressableHighlight({
  children,
  style,
  className,
  radius,
  ...rest
}: Props) {
  const { isDark } = useAppTheme();
  const rippleColor = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.08)';
  const iosOverlay = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';

  const flat = StyleSheet.flatten(style) ?? {};
  const shell = pick(flat, SHELL_KEYS);
  const face = omit(flat, SHELL_KEYS);

  const resolvedRadius =
    typeof radius === 'number'
      ? radius
      : typeof flat.borderRadius === 'number'
        ? flat.borderRadius
        : undefined;

  const clip =
    resolvedRadius != null
      ? { borderRadius: resolvedRadius, overflow: 'hidden' as const }
      : { overflow: 'hidden' as const };

  const fillsShell =
    shell.width != null ||
    shell.height != null ||
    shell.flex != null ||
    shell.flexGrow != null;

  return (
    <View collapsable={false} style={[shell, clip]}>
      <Pressable
        {...rest}
        className={className}
        android_ripple={{ color: rippleColor, borderless: false }}
        style={[
          face,
          resolvedRadius != null ? { borderRadius: resolvedRadius } : null,
          fillsShell ? { flex: 1, alignSelf: 'stretch' } : null,
        ]}
      >
        {({ pressed }) => (
          <>
            {children}
            {Platform.OS === 'ios' && pressed ? (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  resolvedRadius != null ? { borderRadius: resolvedRadius } : null,
                  { backgroundColor: iosOverlay },
                ]}
              />
            ) : null}
          </>
        )}
      </Pressable>
    </View>
  );
}
