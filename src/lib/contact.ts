import { Linking } from 'react-native';

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function openWhatsApp(phone: string) {
  const n = normalizePhone(phone);
  return Linking.openURL(`https://wa.me/${n}`);
}

export function openCall(phone: string) {
  const digits = phone.replace(/\D/g, '');
  return Linking.openURL(`tel:${digits}`);
}
