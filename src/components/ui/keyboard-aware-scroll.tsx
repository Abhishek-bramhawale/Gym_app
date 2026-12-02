import { forwardRef, useEffect, useMemo, useState, type ComponentProps } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
  type ScrollViewProps,
} from 'react-native';

type Props = ScrollViewProps & {
  /** Extra space below content when keyboard is closed. */
  bottomOffset?: number;
  /** Wrap with KeyboardAvoidingView on iOS (default true). */
  avoiding?: boolean;
};

function flattenPaddingBottom(style: StyleProp<ViewStyle> | undefined): number {
  if (!style) return 0;
  const flat = StyleSheet.flatten(style) as ViewStyle | undefined;
  const pb = flat?.paddingBottom;
  if (typeof pb === 'number') return pb;
  if (typeof flat?.padding === 'number') return flat.padding;
  return 0;
}

/**
 * ScrollView that stays scrollable while the keyboard is open.
 * Adds keyboard-height padding under content so fields below the fold can be reached.
 */
export const KeyboardAwareScrollView = forwardRef<ScrollView, Props>(
  function KeyboardAwareScrollView(
    { bottomOffset = 24, avoiding = true, contentContainerStyle, style, children, ...rest },
    ref
  ) {
    const [keyboardHeight, setKeyboardHeight] = useState(0);

    useEffect(() => {
      const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
      const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
      const showSub = Keyboard.addListener(showEvent, (e) => {
        setKeyboardHeight(e.endCoordinates.height);
      });
      const hideSub = Keyboard.addListener(hideEvent, () => {
        setKeyboardHeight(0);
      });
      return () => {
        showSub.remove();
        hideSub.remove();
      };
    }, []);

    const basePad = Math.max(bottomOffset, flattenPaddingBottom(contentContainerStyle));
    // Always pad by keyboard height so content can scroll above keys (Expo Go often ignores resize).
    const paddingBottom = keyboardHeight > 0 ? basePad + keyboardHeight + 16 : basePad;

    const mergedContentStyle = useMemo(
      () => [
        contentContainerStyle,
        {
          flexGrow: 1,
          paddingBottom,
        },
      ],
      [contentContainerStyle, paddingBottom]
    );

    const scroll = (
      <ScrollView
        ref={ref}
        style={[{ flex: 1 }, style]}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="on-drag"
        nestedScrollEnabled
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        showsVerticalScrollIndicator
        contentContainerStyle={mergedContentStyle}
        {...rest}
      >
        {children}
      </ScrollView>
    );

    if (!avoiding || Platform.OS !== 'ios') {
      return scroll;
    }

    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding" keyboardVerticalOffset={8}>
        {scroll}
      </KeyboardAvoidingView>
    );
  }
);

export type KeyboardAwareScrollViewProps = ComponentProps<typeof KeyboardAwareScrollView>;
