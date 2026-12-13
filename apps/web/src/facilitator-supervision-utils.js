export function normalizeSupervisionInput(payload = {}) {
  const titulo = typeof payload.titulo === 'string' ? payload.titulo.trim() : '';
  const fecha = typeof payload.fecha === 'string' ? payload.fecha.trim() : '';
  const duracionMinutos = Number(payload.duracionMinutos);
  const participantes = Array.isArray(payload.participantes)
    ? [...new Set(payload.participantes.map((id) => String(id || '').trim()).filter(Boolean))]
    : [];
  if (!titulo) throw new Error('El título de la supervisión es obligatorio.');
  if (!fecha) throw new Error('La fecha de supervisión es obligatoria.');
  if (!Number.isInteger(duracionMinutos) || duracionMinutos < 15 || duracionMinutos > 180) {
    throw new Error('La duración debe estar entre 15 y 180 minutos.');
  }
  return { titulo, fecha, duracionMinutos, participantes };
}

export function buildSupervisionRoomUrl(roomName) {
  const normalized = String(roomName || '').trim();
  return normalized ? `/sala?room=${encodeURIComponent(normalized)}` : null;
}
