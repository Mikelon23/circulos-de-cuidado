export function formatFacilitatorSessionDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Fecha por confirmar';
  return date.toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function filterFacilitatorAlerts(alerts = [], circleId = '') {
  if (!Array.isArray(alerts)) return [];
  if (!circleId) return alerts;
  return alerts.filter((alert) => alert.circleId === circleId);
}
