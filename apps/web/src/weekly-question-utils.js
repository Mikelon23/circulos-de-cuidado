export function formatWeeklyQuestionDate(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('es-ES', {
    day: '2-digit',
    month: 'short',
  });
}

export function normalizeWeeklyAnswer(contenido) {
  const normalized = typeof contenido === 'string' ? contenido.trim() : '';
  if (!normalized) throw new Error('La respuesta es obligatoria.');
  if (normalized.length > 1000) {
    throw new Error('La respuesta debe tener 1000 caracteres o menos.');
  }
  return normalized;
}
