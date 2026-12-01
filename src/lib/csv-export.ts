import {
  cacheDirectory,
  documentDirectory,
  EncodingType,
  writeAsStringAsync,
} from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';

function escapeCell(value: unknown): string {
  if (value == null) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv(rows: Record<string, unknown>[]): string {
  if (!rows.length) return '';
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ];
  return lines.join('\n');
}

async function shareCsv(filename: string, csv: string) {
  if (!csv) throw new Error('No data to export');

  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }

  const base = cacheDirectory ?? documentDirectory;
  if (!base) throw new Error('No writable directory available');
  const path = `${base}${filename}`;
  await writeAsStringAsync(path, csv, { encoding: EncodingType.UTF8 });

  const available = await Sharing.isAvailableAsync();
  if (!available) throw new Error('Sharing is not available on this device');
  await Sharing.shareAsync(path, {
    mimeType: 'text/csv',
    dialogTitle: filename,
    UTI: 'public.comma-separated-values-text',
  });
}

export async function exportMembersCsv() {
  const { data, error } = await supabase.from('members').select('*').order('full_name');
  if (error) throw error;
  const csv = rowsToCsv((data ?? []) as Record<string, unknown>[]);
  await shareCsv(`hifi-members-${Date.now()}.csv`, csv || 'id\n');
}

export async function exportPaymentsCsv() {
  const { data, error } = await supabase.from('payments').select('*').order('payment_date', {
    ascending: false,
  });
  if (error) throw error;
  const csv = rowsToCsv((data ?? []) as Record<string, unknown>[]);
  await shareCsv(`hifi-payments-${Date.now()}.csv`, csv || 'id\n');
}

export async function exportTransformationPhotosCsv() {
  const { data, error } = await supabase
    .from('transformation_photos')
    .select('id, member_id, cloudinary_public_id, image_url, taken_at, created_at')
    .order('taken_at', { ascending: false });
  if (error) throw error;
  const csv = rowsToCsv((data ?? []) as Record<string, unknown>[]);
  await shareCsv(`hifi-transformation-photos-${Date.now()}.csv`, csv || 'id\n');
}
