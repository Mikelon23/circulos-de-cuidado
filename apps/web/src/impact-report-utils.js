export function formatImpactPercentage(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 'N/A';
  return `${number.toFixed(1)}%`;
}

export function formatImpactAverage(value) {
  if (value === null || value === undefined) return 'Sin datos';
  const number = Number(value);
  if (!Number.isFinite(number)) return 'Sin datos';
  return `${number.toFixed(1)} / 10`;
}
