const crypto = require('node:crypto');

const VALID_STATES = new Set(['pending', 'confirmed', 'cancelled', 'completed']);

function normalizeDate(value, fieldName) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    throw new Error(`${fieldName} no es válida`);
  }
  return date.toISOString();
}

function sanitizeRequest(request) {
  return {
    ...request,
  };
}

function createMentoringService({ facilitatorService } = {}) {
  if (!facilitatorService || typeof facilitatorService.listFacilitators !== 'function') {
    throw new Error('Se requiere un servicio de facilitadores válido');
  }

  const requests = [];

  function getFacilitator(facilitatorId) {
    const normalizedId = String(facilitatorId || '').trim();
    if (!normalizedId) {
      throw new Error('El facilitador es obligatorio');
    }
    const facilitator = facilitatorService
      .listFacilitators()
      .find((candidate) => candidate.id === normalizedId);
    if (!facilitator || facilitator.activo === false) {
      throw new Error('Facilitador no encontrado o inactivo');
    }
    return facilitator;
  }

  function createRequest(payload = {}) {
    const caregiverId = String(payload.caregiverId || payload.usuarioId || '').trim();
    const facilitatorId = String(payload.facilitatorId || '').trim();
    const topic = String(payload.topic || payload.tema || '').trim();
    const preferredAt = normalizeDate(
      payload.preferredAt || payload.fechaPreferida,
      'La fecha preferida'
    );
    const durationMinutes = Number(payload.durationMinutes || payload.duracionMinutos || 45);

    if (!caregiverId) {
      throw new Error('El cuidador es obligatorio');
    }
    getFacilitator(facilitatorId);
    if (!topic) {
      throw new Error('El tema de la conversación es obligatorio');
    }
    if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 90) {
      throw new Error('La duración debe estar entre 15 y 90 minutos');
    }

    const now = new Date();
    if (Date.parse(preferredAt) <= now.getTime()) {
      throw new Error('La fecha preferida debe ser futura');
    }

    const request = {
      id: crypto.randomUUID(),
      caregiverId,
      facilitatorId,
      topic,
      preferredAt,
      durationMinutes,
      status: 'pending',
      scheduledAt: null,
      roomName: null,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    requests.push(request);
    return sanitizeRequest(request);
  }

  function listRequests(userId, role = 'cuidador') {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El usuario es obligatorio');
    }
    let result = [...requests];
    if (role !== 'admin') {
      if (role === 'facilitador') {
        const facilitator = facilitatorService
          .listFacilitators()
          .find((candidate) => candidate.usuarioId === normalizedUserId);
        result = facilitator
          ? result.filter((request) => request.facilitatorId === facilitator.id)
          : [];
      } else {
        result = result.filter((request) => request.caregiverId === normalizedUserId);
      }
    }
    return result
      .slice()
      .sort((a, b) => new Date(a.preferredAt) - new Date(b.preferredAt))
      .map(sanitizeRequest);
  }

  function confirmRequest(requestId, facilitatorUserId, role = 'facilitador', scheduledAt) {
    const request = requests.find((candidate) => candidate.id === requestId);
    if (!request) {
      throw new Error('Solicitud no encontrada');
    }
    if (role !== 'admin') {
      const facilitator = facilitatorService
        .listFacilitators()
        .find((candidate) => candidate.id === request.facilitatorId);
      if (!facilitator || facilitator.usuarioId !== facilitatorUserId) {
        throw new Error('Solo el facilitador asignado puede confirmar la cita');
      }
    }
    if (request.status !== 'pending') {
      throw new Error('La solicitud ya fue procesada');
    }
    const schedule = normalizeDate(
      scheduledAt || request.preferredAt,
      'La fecha agendada'
    );
    if (Date.parse(schedule) <= Date.now()) {
      throw new Error('La fecha agendada debe ser futura');
    }
    const now = new Date().toISOString();
    request.status = 'confirmed';
    request.scheduledAt = schedule;
    request.roomName = `mentoria-${request.id.slice(0, 8)}`;
    request.updatedAt = now;
    return sanitizeRequest(request);
  }

  function cancelRequest(requestId, userId, role = 'cuidador') {
    const request = requests.find((candidate) => candidate.id === requestId);
    if (!request) {
      throw new Error('Solicitud no encontrada');
    }
    if (role !== 'admin' && userId !== request.caregiverId) {
      const facilitator = facilitatorService
        .listFacilitators()
        .find((candidate) => candidate.id === request.facilitatorId);
      if (!facilitator || facilitator.usuarioId !== userId) {
        throw new Error('No tienes permiso para cancelar esta cita');
      }
    }
    if (request.status === 'cancelled' || request.status === 'completed') {
      throw new Error('La solicitud ya fue cerrada');
    }
    request.status = 'cancelled';
    request.updatedAt = new Date().toISOString();
    return sanitizeRequest(request);
  }

  function completeRequest(requestId, facilitatorUserId, role = 'facilitador') {
    const request = requests.find((candidate) => candidate.id === requestId);
    if (!request) {
      throw new Error('Solicitud no encontrada');
    }
    if (role !== 'admin') {
      const facilitator = facilitatorService
        .listFacilitators()
        .find((candidate) => candidate.id === request.facilitatorId);
      if (!facilitator || facilitator.usuarioId !== facilitatorUserId) {
        throw new Error('Solo el facilitador asignado puede completar la cita');
      }
    }
    if (request.status !== 'confirmed') {
      throw new Error('Solo una cita confirmada puede completarse');
    }
    request.status = 'completed';
    request.updatedAt = new Date().toISOString();
    return sanitizeRequest(request);
  }

  return {
    createRequest,
    listRequests,
    confirmRequest,
    cancelRequest,
    completeRequest,
  };
}

module.exports = {
  createMentoringService,
  VALID_STATES,
};
