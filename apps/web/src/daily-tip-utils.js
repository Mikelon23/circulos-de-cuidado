export function getTipDayKey(reference = new Date()) {
  const date = new Date(reference);
  if (Number.isNaN(date.getTime())) {
    throw new Error('La fecha de referencia no es válida.');
  }
  return date.toISOString().slice(0, 10);
}

export function normalizeDailyTipInput(payload = {}) {
  const titulo = typeof payload.titulo === 'string' ? payload.titulo.trim() : '';
  const consejo =
    typeof payload.consejo === 'string'
      ? payload.consejo.trim()
      : typeof payload.tip === 'string'
        ? payload.tip.trim()
        : '';
  if (!titulo) throw new Error('El título del consejo es obligatorio.');
  if (!consejo) throw new Error('El consejo es obligatorio.');
  if (consejo.length > 500) {
    throw new Error('El consejo debe tener 500 caracteres o menos.');
  }
  return {
    titulo,
    consejo,
    categoria: typeof payload.categoria === 'string' && payload.categoria.trim()
      ? payload.categoria.trim()
      : 'comunidad',
  };
}
