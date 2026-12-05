import { useCallback, useRef, useState } from 'react';

import {
  EMPTY_UPLOAD_PROGRESS,
  type UploadProgressInfo,
} from '@/components/ui/upload-progress-dialog';
import type { UploadOptions, UploadProgressEvent } from '@/lib/cloudinary';

type StartOptions = {
  total?: number;
  subtitle?: string;
};

/**
 * Shared upload-progress dialog state + AbortController for image uploads.
 */
export function useUploadProgress() {
  const [progress, setProgress] = useState<UploadProgressInfo>(EMPTY_UPLOAD_PROGRESS);
  const abortRef = useRef<AbortController | null>(null);
  const sessionRef = useRef({
    bytes: 0,
    start: 0,
    lastLoaded: 0,
    lastAt: 0,
    total: 1,
    fileLast: 0,
  });

  const begin = useCallback((opts?: StartOptions) => {
    const controller = new AbortController();
    abortRef.current = controller;
    const total = Math.max(1, opts?.total ?? 1);
    const now = Date.now();
    sessionRef.current = {
      bytes: 0,
      start: now,
      lastLoaded: 0,
      lastAt: now,
      total,
      fileLast: 0,
    };
    setProgress({
      visible: true,
      current: 1,
      total,
      overallPercent: 0,
      filePercent: 0,
      speedBps: 0,
      loadedBytes: 0,
      totalBytes: 0,
      subtitle: opts?.subtitle,
    });
    return controller;
  }, []);

  const makeFileProgressHandler = useCallback((fileIndex: number): UploadOptions['onProgress'] => {
    sessionRef.current.fileLast = 0;
    return ({ loaded, total }: UploadProgressEvent) => {
      const s = sessionRef.current;
      const delta = Math.max(0, loaded - s.fileLast);
      s.fileLast = loaded;
      s.bytes += delta;

      const now = Date.now();
      const dt = Math.max(0.05, (now - s.lastAt) / 1000);
      const instant = Math.max(0, (s.bytes - s.lastLoaded) / dt);
      const elapsed = Math.max(0.2, (now - s.start) / 1000);
      const average = s.bytes / elapsed;
      const speedBps = instant > 0 ? instant * 0.35 + average * 0.65 : average;
      s.lastLoaded = s.bytes;
      s.lastAt = now;

      const filePercent = total > 0 ? (loaded / total) * 100 : 0;
      const overallPercent = ((fileIndex + (total > 0 ? loaded / total : 0)) / s.total) * 100;

      setProgress((prev) => ({
        ...prev,
        visible: true,
        current: fileIndex + 1,
        total: s.total,
        overallPercent,
        filePercent,
        speedBps,
        loadedBytes: s.bytes,
        totalBytes:
          total > 0 ? s.bytes - loaded + total + (s.total - 1 - fileIndex) * total : s.bytes,
      }));
    };
  }, []);

  const markFileDone = useCallback((fileIndex: number) => {
    const s = sessionRef.current;
    s.fileLast = 0;
    setProgress((prev) => ({
      ...prev,
      current: Math.min(fileIndex + 2, s.total),
      overallPercent: ((fileIndex + 1) / s.total) * 100,
      filePercent: 100,
    }));
  }, []);

  const end = useCallback(() => {
    abortRef.current = null;
    setProgress(EMPTY_UPLOAD_PROGRESS);
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const uploadOptionsFor = useCallback(
    (fileIndex = 0): UploadOptions => ({
      signal: abortRef.current?.signal,
      onProgress: makeFileProgressHandler(fileIndex),
    }),
    [makeFileProgressHandler]
  );

  return {
    progress,
    begin,
    end,
    cancel,
    markFileDone,
    uploadOptionsFor,
  };
}
