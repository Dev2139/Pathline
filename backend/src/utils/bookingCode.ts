import { randomBytes } from 'node:crypto';

/**
 * Generates a booking code in IST format: PLyymmddhhmm<4-char uppercase hex>
 * Example: PL2612290044A7F2
 */
export function generateBookingCode(date = new Date()): string {
  const ist = new Date(date.getTime() + 330 * 60 * 1000);
  const yy = String(ist.getUTCFullYear()).slice(-2);
  const mm = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(ist.getUTCDate()).padStart(2, '0');
  const hh = String(ist.getUTCHours()).padStart(2, '0');
  const min = String(ist.getUTCMinutes()).padStart(2, '0');
  const rand = randomBytes(2).toString('hex').toUpperCase();
  return `PL${yy}${mm}${dd}${hh}${min}${rand}`;
}
