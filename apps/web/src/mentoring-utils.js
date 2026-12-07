export function normalizeMentoringInput(payload = {}) {
  const facilitatorId =
    typeof payload.facilitatorId === 'string' ? payload.facilitatorId.trim() : '';
  const topic = typeof payload.topic === 'string' ? payload.topic.trim() : '';
  const preferredAt =
    typeof payload.preferredAt === 'string' ? payload.preferredAt.trim() : '';
  const durationMinutes = Number(payload.durationMinutes);

  if (!facilitatorId) throw new Error('Selecciona un facilitador.');
  if (!topic) throw new Error('Describe el tema de la conversación.');
  if (!preferredAt) throw new Error('Selecciona una fecha y hora.');
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 90) {
    throw new Error('La duración debe estar entre 15 y 90 minutos.');
  }
  return { facilitatorId, topic, preferredAt, durationMinutes };
}

export function buildMentoringRoomUrl(roomName) {
  const normalized = String(roomName || '').trim();
  if (!normalized) return null;
  return `/sala?room=${encodeURIComponent(normalized)}`;
}
