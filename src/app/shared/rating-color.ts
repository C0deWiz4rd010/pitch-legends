/** Maps a 0-99 rating to a themed color for badges and bars. */
export function ratingColor(value: number): string {
  if (value >= 85) return '#c8fc67';
  if (value >= 78) return '#84e28d';
  if (value >= 70) return '#ffd06b';
  if (value >= 60) return '#ffab5e';
  return '#ff7f8f';
}

/** Softer background tint for the same rating scale. */
export function ratingTint(value: number): string {
  if (value >= 85) return 'rgb(200 252 103 / 16%)';
  if (value >= 78) return 'rgba(132, 226, 141, 0.16)';
  if (value >= 70) return 'rgb(255 208 107 / 16%)';
  if (value >= 60) return 'rgba(255, 171, 94, 0.16)';
  return 'rgb(255 127 143 / 16%)';
}

export function moraleIcon(morale: number): string {
  if (morale >= 80) return '++';
  if (morale >= 60) return '+';
  if (morale >= 40) return '=';
  if (morale >= 25) return '-';
  return '--';
}

export function formatCoins(value: number): string {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(2).replace(/\.00$/, '') + 'M';
  if (value >= 1000) return Math.round(value / 1000) + 'k';
  return String(value);
}
