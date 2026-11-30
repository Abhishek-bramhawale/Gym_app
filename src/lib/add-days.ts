/** Add calendar months to a YYYY-MM-DD date (UTC-safe for date-only values). */
export function addMonthsISO(isoDate: string, months: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCMonth(date.getUTCMonth() + months);
  return date.toISOString().slice(0, 10);
}

/** Add calendar days to a YYYY-MM-DD date. */
export function addDaysToISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export function ageFromDob(dob: string, todayISO: string): number | null {
  const [ty, tm, td] = todayISO.split('-').map(Number);
  const [by, bm, bd] = dob.split('-').map(Number);
  let age = ty - by;
  if (tm < bm || (tm === bm && td < bd)) age -= 1;
  return age >= 0 ? age : null;
}
