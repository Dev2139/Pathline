export function formatInr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 ? 2 : 0,
  }).format(rupees);
}

export function discountPercent(mrpPaise: number, pricePaise: number): number {
  if (mrpPaise <= pricePaise || mrpPaise <= 0) return 0;
  return Math.round(((mrpPaise - pricePaise) / mrpPaise) * 100);
}

export function formatTurnaround(hours: number): string {
  if (hours < 24) return `${hours} hrs`;
  const days = Math.round(hours / 24);
  return days === 1 ? '24 hrs' : `${days} days`;
}
