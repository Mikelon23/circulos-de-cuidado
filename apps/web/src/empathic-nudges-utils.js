export function buildEmpathicNudge(elapsedDays) {
  const safeDays = Math.max(0, Number(elapsedDays) || 0);
  if (safeDays < 3) return null;
  if (safeDays === 3) {
    return 'Hace 3 días que no haces check-in. ¿Todo bien?';
  }
  return `Hace ${safeDays} días que no haces check-in. ¿Todo bien?`;
}
