const crypto = require('node:crypto');

function createRapidSupportService({ circleService, memberService } = {}) {
  if (!circleService || typeof circleService.getCircle !== 'function') {
    throw new Error('Se requiere un servicio de círculos válido');
  }
  if (!memberService || typeof memberService.listMembers !== 'function') {
    throw new Error('Se requiere un servicio de miembros válido');
  }

  const requests = [];

  function getActiveMembers(circleId) {
    return memberService
      .listMembers()
      .filter((member) => member.circleId === circleId && member.estado === 'activo');
  }

  function assertActiveMember(circleId, userId) {
    const normalizedCircleId = String(circleId || '').trim();
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedCircleId) {
      throw new Error('El identificador del círculo es obligatorio');
    }
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    circleService.getCircle(normalizedCircleId);
    const isActive = getActiveMembers(normalizedCircleId).some(
      (member) => member.usuarioId === normalizedUserId
    );
    if (!isActive) {
      throw new Error('Debes ser miembro activo del círculo');
    }
  }

  function createRequest(circleId, userId, payload = {}) {
    assertActiveMember(circleId, userId);
    const normalizedCircle = String(circleId).trim();
    const normalizedUser = String(userId).trim();
    const note = String(payload.note || payload.nota || '').trim();
    if (note.length > 500) {
      throw new Error('La nota debe tener 500 caracteres o menos');
    }

    const recipients = getActiveMembers(normalizedCircle)
      .map((member) => member.usuarioId)
      .filter((memberId) => memberId !== normalizedUser);
    if (!recipients.length) {
      throw new Error('No hay miembros activos disponibles para recibir apoyo');
    }

    const now = new Date().toISOString();
    const request = {
      id: crypto.randomUUID(),
      circleId: normalizedCircle,
      requesterId: normalizedUser,
      note: note || null,
      status: 'open',
      recipients: recipients.map((recipientId) => ({
        userId: recipientId,
        status: 'pending',
        respondedAt: null,
      })),
      createdAt: now,
      updatedAt: now,
    };
    requests.push(request);
    return sanitizeRequest(request);
  }

  function sanitizeRequest(request) {
    return {
      ...request,
      recipients: request.recipients.map((recipient) => ({ ...recipient })),
    };
  }

  function getRequestsForUser(userId) {
    const normalizedUser = String(userId || '').trim();
    if (!normalizedUser) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    return requests
      .filter((request) =>
        request.recipients.some(
          (recipient) => recipient.userId === normalizedUser
        )
      )
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(sanitizeRequest);
  }

  function respondToRequest(requestId, userId) {
    const normalizedRequestId = String(requestId || '').trim();
    const normalizedUser = String(userId || '').trim();
    if (!normalizedRequestId) {
      throw new Error('El identificador de la solicitud es obligatorio');
    }
    if (!normalizedUser) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const request = requests.find((candidate) => candidate.id === normalizedRequestId);
    if (!request) {
      throw new Error('Solicitud de apoyo no encontrada');
    }
    const recipient = request.recipients.find(
      (candidate) => candidate.userId === normalizedUser
    );
    if (!recipient) {
      throw new Error('Esta solicitud no está dirigida a ti');
    }
    const now = new Date().toISOString();
    recipient.status = 'responded';
    recipient.respondedAt = now;
    request.updatedAt = now;
    if (request.recipients.every((candidate) => candidate.status === 'responded')) {
      request.status = 'responded';
    }
    return sanitizeRequest(request);
  }

  return {
    createRequest,
    getRequestsForUser,
    respondToRequest,
  };
}

module.exports = {
  createRapidSupportService,
};
