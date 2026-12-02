import { forwardRef, useEffect, useState, type ComponentProps } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type ScrollViewProps,
} from 'react-native';

type Props = ScrollViewProps & {
  /** Extra space above the keyboard after scrolling. */
  bottomOffset?: number;
  /** Wrap with KeyboardAvoidingView (default true). */
  avoiding?: boolean;
};

/**
 * ScrollView that keeps focused inputs visible above the keyboard.
 * Works for full screens; Modals/sheets should also lift via DraggableBottomSheet.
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

    const scroll = (
      <ScrollView
        ref={ref}
        style={[{ flex: 1 }, style]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[
          {
            flexGrow: 1,
            paddingBottom: bottomOffset + (avoiding && Platform.OS === 'android' ? 0 : 0),
          },
          // Extra inset when keyboard open so last fields can scroll above it
          keyboardHeight > 0 ? { paddingBottom: bottomOffset + 12 } : null,
          contentContainerStyle,
        ]}
        {...rest}
      >
        {children}
      </ScrollView>
    );

    if (!avoiding) return scroll;

    // Android: app.json uses softwareKeyboardLayoutMode "resize" (window shrinks).
    // Only apply KAV padding on iOS to avoid double-offset.
    return (
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        {scroll}
      </KeyboardAvoidingView>
    );
  }
);

export type KeyboardAwareScrollViewProps = ComponentProps<typeof KeyboardAwareScrollView>;
