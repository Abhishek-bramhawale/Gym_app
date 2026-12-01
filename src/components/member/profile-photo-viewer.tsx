import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, Modal, Text, View, Pressable } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppTheme } from '@/lib/theme-context';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const MIN_SCALE = 1;
const MAX_SCALE = 4;

type Props = {
  visible: boolean;
  uri: string | null;
  busy?: boolean;
  onClose: () => void;
  onReplace: (source: 'camera' | 'gallery') => void;
  onRemove: () => void;
};

export function ProfilePhotoViewer({
  visible,
  uri,
  busy,
  onClose,
  onReplace,
  onRemove,
}: Props) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showHint, setShowHint] = useState(true);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  useEffect(() => {
    if (!visible) {
      scale.value = 1;
      savedScale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
      savedX.value = 0;
      savedY.value = 0;
      setMenuOpen(false);
      setShowHint(true);
      return;
    }
    setShowHint(true);
    const t = setTimeout(() => setShowHint(false), 4000);
    return () => clearTimeout(t);
  }, [visible, scale, savedScale, translateX, translateY, savedX, savedY]);

  function closeAll() {
    setMenuOpen(false);
    onClose();
  }

  function resetZoom() {
    'worklet';
    scale.value = withTiming(1);
    savedScale.value = 1;
    translateX.value = withTiming(0);
    translateY.value = withTiming(0);
    savedX.value = 0;
    savedY.value = 0;
  }

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, savedScale.value * e.scale));
      scale.value = next;
    })
    .onEnd(() => {
      savedScale.value = scale.value;
      if (scale.value <= 1.05) {
        resetZoom();
      }
    });

  const pan = Gesture.Pan()
    .averageTouches(true)
    .onUpdate((e) => {
      if (scale.value <= 1) return;
      translateX.value = savedX.value + e.translationX;
      translateY.value = savedY.value + e.translationY;
    })
    .onEnd(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
      if (scale.value <= 1.05) {
        resetZoom();
      }
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      if (scale.value > 1.1) {
        resetZoom();
      } else {
        scale.value = withTiming(2.2);
        savedScale.value = 2.2;
      }
    });

  const composed = Gesture.Simultaneous(pinch, pan, doubleTap);

  const imageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closeAll}
    >
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000000' }}>
        <View
          style={{
            paddingTop: insets.top + 8,
            paddingHorizontal: 12,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            zIndex: 2,
          }}
        >
          <Pressable
            onPress={closeAll}
            style={{
              height: 40,
              width: 40,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 20,
              backgroundColor: 'rgba(255,255,255,0.12)',
            }}
          >
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>

          <View>
            <Pressable
              onPress={() => setMenuOpen((v) => !v)}
              style={{
                height: 40,
                width: 40,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 20,
                backgroundColor: 'rgba(255,255,255,0.12)',
              }}
            >
              <Ionicons name="ellipsis-vertical" size={20} color="#FFFFFF" />
            </Pressable>

            {menuOpen ? (
              <View
                style={{
                  position: 'absolute',
                  top: 46,
                  right: 0,
                  minWidth: 168,
                  borderRadius: 14,
                  backgroundColor: '#1A1A1A',
                  paddingVertical: 6,
                  borderWidth: 1,
                  borderColor: '#2A2A2A',
                  elevation: 8,
                }}
              >
                <MenuItem
                  icon="images-outline"
                  label="Replace from gallery"
                  onPress={() => {
                    setMenuOpen(false);
                    onReplace('gallery');
                  }}
                />
                <MenuItem
                  icon="camera-outline"
                  label="Replace with camera"
                  onPress={() => {
                    setMenuOpen(false);
                    onReplace('camera');
                  }}
                />
                {uri ? (
                  <MenuItem
                    icon="trash-outline"
                    label="Remove photo"
                    danger
                    onPress={() => {
                      setMenuOpen(false);
                      onRemove();
                    }}
                  />
                ) : null}
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          {busy ? (
            <ActivityIndicator color={colors.primary} size="large" />
          ) : uri ? (
            <GestureDetector gesture={composed}>
              <Animated.View style={[{ width: SCREEN_W, height: SCREEN_H * 0.75 }, imageStyle]}>
                <Pressable style={{ flex: 1 }} onPress={() => setMenuOpen(false)}>
                  <Image
                    source={{ uri }}
                    style={{ width: '100%', height: '100%' }}
                    contentFit="contain"
                  />
                </Pressable>
              </Animated.View>
            </GestureDetector>
          ) : (
            <View style={{ alignItems: 'center', gap: 12 }}>
              <Ionicons name="person-circle-outline" size={120} color="#6B7280" />
              <Text
                style={{
                  fontFamily: 'Poppins_500Medium',
                  fontSize: 14,
                  color: '#9CA3AF',
                }}
              >
                No profile photo
              </Text>
            </View>
          )}
        </View>

        {uri && !busy && showHint ? (
          <Text
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: insets.bottom + 12,
              textAlign: 'center',
              color: 'rgba(255,255,255,0.45)',
              fontFamily: 'Poppins_400Regular',
              fontSize: 11,
            }}
          >
            Pinch to zoom · double-tap to zoom
          </Text>
        ) : null}
      </GestureHandlerRootView>
    </Modal>
  );
}

function MenuItem({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const { colors } = useAppTheme();
  const accent = danger ? colors.statusExpired : '#FFFFFF';
  return (
    <Pressable
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
      }}
    >
      <Ionicons name={icon} size={18} color={accent} />
      <Text
        style={{
          fontFamily: 'Poppins_500Medium',
          fontSize: 13,
          color: accent,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
