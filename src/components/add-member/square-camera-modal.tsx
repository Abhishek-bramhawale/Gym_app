import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions, type CameraType } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cropCenterSquareAndCompress } from '@/lib/image';
import { useAppTheme } from '@/lib/theme-context';

const SCREEN_W = Dimensions.get('window').width;
const SQUARE = Math.min(SCREEN_W - 32, 360);

type Props = {
  visible: boolean;
  onClose: () => void;
  onCaptured: (uri: string) => void;
};

/**
 * Full-screen camera with a strict 1:1 viewfinder.
 * Capture uses what's in the square — no manual crop step.
 */
export function SquareCameraModal({ visible, onClose, onCaptured }: Props) {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>('back');
  const [ready, setReady] = useState(false);
  const [capturing, setCapturing] = useState(false);

  useEffect(() => {
    if (!visible) {
      setReady(false);
      setCapturing(false);
      return;
    }
    setFacing('back');
    if (!permission?.granted && permission?.canAskAgain !== false) {
      void requestPermission();
    }
  }, [visible, permission, requestPermission]);

  async function onCapture() {
    if (!cameraRef.current || !ready || capturing) return;
    setCapturing(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 1 });
      if (!photo?.uri) return;
      const uri = await cropCenterSquareAndCompress(photo.uri, photo.width, photo.height);
      onCaptured(uri);
    } finally {
      setCapturing(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { backgroundColor: '#000', paddingTop: insets.top }]}>
        <View style={styles.header}>
          <Pressable onPress={onClose} style={styles.headerBtn} hitSlop={8}>
            <Ionicons name="close" size={26} color="#FFF" />
          </Pressable>
          <Text style={styles.headerTitle}>1:1 photo</Text>
          <Pressable
            onPress={() => setFacing((f) => (f === 'front' ? 'back' : 'front'))}
            style={styles.headerBtn}
            hitSlop={8}
          >
            <Ionicons name="camera-reverse-outline" size={24} color="#FFF" />
          </Pressable>
        </View>

        <View style={styles.stage}>
          {!permission ? (
            <ActivityIndicator color="#FFF" />
          ) : !permission.granted ? (
            <Pressable onPress={() => void requestPermission()} style={styles.permBox}>
              <Text style={styles.permText}>Allow camera access</Text>
            </Pressable>
          ) : (
            <View style={[styles.square, { borderColor: colors.primary }]}>
              <CameraView
                ref={cameraRef}
                style={StyleSheet.absoluteFill}
                facing={facing}
                mirror={facing === 'front'}
                mode="picture"
                onCameraReady={() => setReady(true)}
              />
            </View>
          )}
          <Text style={styles.hint}>Frame the face inside the square</Text>
        </View>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <Pressable
            onPress={() => void onCapture()}
            disabled={!ready || capturing || !permission?.granted}
            style={[
              styles.shutter,
              { backgroundColor: colors.primary, opacity: !ready || capturing ? 0.6 : 1 },
            ]}
          >
            {capturing ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Ionicons name="camera" size={32} color="#FFF" />
            )}
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerBtn: {
    height: 40,
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontFamily: 'Poppins_600SemiBold',
    fontSize: 16,
    color: '#FFF',
  },
  stage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  square: {
    width: SQUARE,
    height: SQUARE,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 3,
    backgroundColor: '#111',
  },
  hint: {
    marginTop: 16,
    fontFamily: 'Poppins_400Regular',
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 12,
  },
  shutter: {
    height: 72,
    width: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: '#FFF',
  },
  permBox: {
    padding: 20,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  permText: {
    fontFamily: 'Poppins_500Medium',
    fontSize: 14,
    color: '#FFF',
  },
});
