import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, Text, View } from 'react-native';

import { useAppTheme } from '@/lib/theme-context';

export type UploadProgressInfo = {
  visible: boolean;
  current: number;
  total: number;
  /** 0–100 overall across the batch */
  overallPercent: number;
  /** 0–100 for the active file (0 if unknown) */
  filePercent: number;
  speedBps: number;
  loadedBytes: number;
  totalBytes: number;
  /** Overrides default subtitle */
  subtitle?: string;
};

export const EMPTY_UPLOAD_PROGRESS: UploadProgressInfo = {
  visible: false,
  current: 0,
  total: 0,
  overallPercent: 0,
  filePercent: 0,
  speedBps: 0,
  loadedBytes: 0,
  totalBytes: 0,
};

type Props = {
  progress: UploadProgressInfo;
  /** When omitted, cancel button is hidden. */
  onCancel?: () => void;
};

export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatSpeed(bps: number): string {
  if (!bps || bps < 1) return '—';
  return `${formatBytes(bps)}/s`;
}

export function UploadProgressDialog({ progress, onCancel }: Props) {
  const { colors } = useAppTheme();
  const pct = Math.max(0, Math.min(100, Math.round(progress.overallPercent)));
  const filePct = Math.max(0, Math.min(100, Math.round(progress.filePercent)));
  const multi = progress.total > 1;

  return (
    <Modal
      visible={progress.visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.65)',
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 28,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 360,
            borderRadius: 24,
            backgroundColor: colors.card,
            paddingHorizontal: 20,
            paddingTop: 22,
            paddingBottom: 18,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 }}>
            <View
              style={{
                height: 44,
                width: 44,
                borderRadius: 14,
                backgroundColor: colors.primaryMuted,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="cloud-upload-outline" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: 'Poppins_700Bold',
                  fontSize: 17,
                  color: colors.text,
                }}
              >
                Uploading
              </Text>
              <Text
                style={{
                  fontFamily: 'Poppins_400Regular',
                  fontSize: 12,
                  color: colors.muted,
                  marginTop: 2,
                }}
              >
                {progress.subtitle
                  ? progress.subtitle
                  : multi
                    ? `Photo ${Math.min(progress.current, progress.total)} of ${progress.total}`
                    : 'Sending image…'}
              </Text>
            </View>
            <Text
              style={{
                fontFamily: 'Poppins_700Bold',
                fontSize: 18,
                color: colors.primary,
              }}
            >
              {pct}%
            </Text>
          </View>

          <View
            style={{
              height: 10,
              borderRadius: 999,
              backgroundColor: colors.elevated,
              overflow: 'hidden',
              marginBottom: 10,
            }}
          >
            <View
              style={{
                height: '100%',
                width: `${pct}%`,
                borderRadius: 999,
                backgroundColor: colors.primary,
              }}
            />
          </View>

          {multi ? (
            <View
              style={{
                height: 4,
                borderRadius: 999,
                backgroundColor: colors.elevated,
                overflow: 'hidden',
                marginBottom: 14,
              }}
            >
              <View
                style={{
                  height: '100%',
                  width: `${filePct}%`,
                  borderRadius: 999,
                  backgroundColor: '#F97316',
                }}
              />
            </View>
          ) : (
            <View style={{ height: 4, marginBottom: 14 }} />
          )}

          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              marginBottom: onCancel ? 18 : 4,
              gap: 12,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: 'Poppins_400Regular',
                  fontSize: 11,
                  color: colors.muted,
                }}
              >
                Speed
              </Text>
              <Text
                style={{
                  fontFamily: 'Poppins_600SemiBold',
                  fontSize: 14,
                  color: colors.text,
                  marginTop: 2,
                }}
              >
                {formatSpeed(progress.speedBps)}
              </Text>
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text
                style={{
                  fontFamily: 'Poppins_400Regular',
                  fontSize: 11,
                  color: colors.muted,
                }}
              >
                Transferred
              </Text>
              <Text
                style={{
                  fontFamily: 'Poppins_600SemiBold',
                  fontSize: 14,
                  color: colors.text,
                  marginTop: 2,
                }}
              >
                {progress.totalBytes > 0
                  ? `${formatBytes(progress.loadedBytes)} / ${formatBytes(progress.totalBytes)}`
                  : formatBytes(progress.loadedBytes)}
              </Text>
            </View>
          </View>

          {onCancel ? (
            <Pressable
              onPress={onCancel}
              style={{
                borderRadius: 999,
                backgroundColor: colors.elevated,
                paddingVertical: 13,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: 'Poppins_600SemiBold',
                  fontSize: 14,
                  color: colors.text,
                }}
              >
                Cancel upload
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
