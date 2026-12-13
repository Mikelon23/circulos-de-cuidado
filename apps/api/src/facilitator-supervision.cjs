const crypto = require('node:crypto');

const VALID_STATES = new Set(['programada', 'en_curso', 'finalizada', 'cancelada']);

function normalizeDate(value) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    throw new Error('La fecha de supervisión no es válida');
  }
  return date.toISOString();
}

function createFacilitatorSupervisionService({ facilitatorService } = {}) {
  if (!facilitatorService || typeof facilitatorService.listFacilitators !== 'function') {
    throw new Error('Se requiere un servicio de facilitadores válido');
  }

  const sessions = [];

  function assertFacilitator(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El usuario es obligatorio');
    }
    const facilitator = facilitatorService
      .listFacilitators()
      .find((candidate) => candidate.usuarioId === normalizedUserId);
    if (!facilitator) {
      throw new Error('Perfil de facilitador no encontrado');
    }
    return facilitator;
  }

  function sanitizeSession(session) {
    return {
      ...session,
      participantes: [...session.participantes],
    };
  }

  function createSession(payload = {}) {
    const creatorId = String(payload.creatorId || payload.usuarioId || '').trim();
    const facilitator = assertFacilitator(creatorId);
    const titulo = String(payload.titulo || '').trim();
    const fecha = normalizeDate(payload.fecha || payload.scheduledAt);
    const duracionMinutos = Number(payload.duracionMinutos || 60);
    const participantes = [
      creatorId,
      ...(Array.isArray(payload.participantes)
        ? payload.participantes
        : []),
    ]
      .map((id) => String(id || '').trim())
      .filter(Boolean);
    const uniqueParticipants = [...new Set(participantes)];
    for (const participantId of uniqueParticipants) {
      const participant = facilitatorService
        .listFacilitators()
        .find((candidate) => candidate.usuarioId === participantId);
      if (!participant) {
        throw new Error('Todos los participantes deben ser facilitadores');
      }
    }
    if (!titulo) {
      throw new Error('El título de la supervisión es obligatorio');
    }
    if (!Number.isInteger(duracionMinutos) || duracionMinutos < 15 || duracionMinutos > 180) {
      throw new Error('La duración debe estar entre 15 y 180 minutos');
    }
    if (Date.parse(fecha) <= Date.now()) {
      throw new Error('La supervisión debe agendarse para una fecha futura');
    }

    const session = {
      id: crypto.randomUUID(),
      createdBy: creatorId,
      titulo,
      fecha,
      duracionMinutos,
      participantes: uniqueParticipants,
      estado: 'programada',
      roomName: `supervision-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    sessions.push(session);
    return sanitizeSession(session);
  }

  function listSessions(userId) {
    const normalizedUserId = String(userId || '').trim();
    assertFacilitator(normalizedUserId);
    return sessions
      .filter((session) => session.participantes.includes(normalizedUserId))
      .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
      .map(sanitizeSession);
  }

  function getSession(sessionId, userId) {
    const normalizedSessionId = String(sessionId || '').trim();
    if (!normalizedSessionId) {
      throw new Error('El identificador de la supervisión es obligatorio');
    }
    assertFacilitator(userId);
    const session = sessions.find((candidate) => candidate.id === normalizedSessionId);
    if (!session) {
      throw new Error('Supervisión no encontrada');
    }
    if (!session.participantes.includes(String(userId).trim())) {
      throw new Error('No tienes acceso a esta supervisión');
    }
    return sanitizeSession(session);
  }

  function updateState(sessionId, userId, state) {
    const normalizedState = String(state || '').trim().toLowerCase();
    if (!VALID_STATES.has(normalizedState)) {
      throw new Error('El estado de supervisión no es válido');
    }
    const session = getSession(sessionId, userId);
    if (session.createdBy !== String(userId).trim()) {
      throw new Error('Solo quien creó la supervisión puede cambiar su estado');
    }
    session.estado = normalizedState;
    session.updatedAt = new Date().toISOString();
    return sanitizeSession(session);
  }

  return {
    createSession,
    listSessions,
    getSession,
    updateState,
  };
}

module.exports = {
  createFacilitatorSupervisionService,
  VALID_STATES,
};
