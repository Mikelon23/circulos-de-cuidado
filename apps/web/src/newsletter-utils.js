export function formatNewsletterDateRange(start, end) {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return '';
  const formatter = new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
  });
  return `${formatter.format(startDate)} - ${formatter.format(endDate)}`;
}

export function normalizeNewsletterPreview(preview) {
  if (!preview || typeof preview !== 'object') {
    return { period: null, sessions: [], resources: [], weeklyQuestion: null };
  }
  return {
    period: preview.period || null,
    sessions: Array.isArray(preview.sessions) ? preview.sessions : [],
    resources: Array.isArray(preview.resources) ? preview.resources : [],
    weeklyQuestion: preview.weeklyQuestion || null,
  };
}
