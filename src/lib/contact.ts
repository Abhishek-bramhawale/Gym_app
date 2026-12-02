import { Linking } from 'react-native';

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

/** Opens WhatsApp chat; optional `text` is prefilled in the composer. */
export function openWhatsApp(phone: string, text?: string) {
  const n = normalizePhone(phone);
  const base = `https://wa.me/${n}`;
  if (!text?.trim()) return Linking.openURL(base);
  return Linking.openURL(`${base}?text=${encodeURIComponent(text.trim())}`);
}

export function openCall(phone: string) {
  const digits = phone.replace(/\D/g, '');
  return Linking.openURL(`tel:${digits}`);
}
