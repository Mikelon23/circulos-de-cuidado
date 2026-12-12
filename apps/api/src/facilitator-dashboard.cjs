function createFacilitatorDashboardService({
  facilitatorService,
  circleService,
  memberService,
  sessionService,
  riskAlertService,
  abandonmentAlertService,
} = {}) {
  if (!facilitatorService || typeof facilitatorService.listFacilitators !== 'function') {
    throw new Error('Se requiere un servicio de facilitadores válido');
  }
  if (!circleService || typeof circleService.listCircles !== 'function') {
    throw new Error('Se requiere un servicio de círculos válido');
  }
  if (!memberService || typeof memberService.listMembers !== 'function') {
    throw new Error('Se requiere un servicio de miembros válido');
  }
  if (!sessionService || typeof sessionService.listSessions !== 'function') {
    throw new Error('Se requiere un servicio de sesiones válido');
  }

  function getDashboard(facilitatorUserId, options = {}) {
    const normalizedUserId = String(facilitatorUserId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del facilitador es obligatorio');
    }

    const facilitator = facilitatorService
      .listFacilitators()
      .find((candidate) => candidate.usuarioId === normalizedUserId);
    if (!facilitator) {
      throw new Error('Perfil de facilitador no encontrado');
    }

    const reference = options.now ? new Date(options.now) : new Date();
    if (Number.isNaN(reference.getTime())) {
      throw new Error('La fecha de referencia no es válida');
    }

    const circles = circleService
      .listCircles()
      .filter(
        (circle) =>
          circle.facilitadorId === facilitator.id ||
          circle.facilitadorId === normalizedUserId
      );
    const circleIds = new Set(circles.map((circle) => circle.id));
    const members = memberService
      .listMembers()
      .filter(
        (member) =>
          circleIds.has(member.circleId) &&
          member.estado === 'activo'
      );

    const sessions = sessionService
      .listSessions()
      .filter((session) => circleIds.has(session.circleId))
      .sort(
        (left, right) =>
          new Date(left.fechaProgramada) - new Date(right.fechaProgramada)
      );
    const futureSessions = sessions.filter(
      (session) =>
        new Date(session.fechaProgramada) >= reference &&
        session.estado !== 'cancelada'
    );

    const riskAlerts = riskAlertService?.getRiskAlerts?.() || [];
    const abandonmentAlerts = abandonmentAlertService?.getAbandonmentAlerts?.() || [];
    const facilitatorRiskAlerts = riskAlerts.filter(
      (alert) =>
        !alert.facilitadorUsuarioId ||
        alert.facilitadorUsuarioId === normalizedUserId ||
        alert.facilitadorId === facilitator.id
    );
    const facilitatorAbandonmentAlerts = abandonmentAlerts.filter(
      (alert) =>
        circleIds.has(alert.circleId) &&
        (!alert.facilitadorUsuarioId ||
          alert.facilitadorUsuarioId === normalizedUserId ||
          alert.facilitadorId === facilitator.id)
    );

    return {
      facilitator: {
        id: facilitator.id,
        usuarioId: facilitator.usuarioId,
        activo: facilitator.activo,
        experienciaYears: facilitator.experienciaYears,
        especialidades: facilitator.especialidades,
      },
      stats: {
        circlesCount: circles.length,
        activeMembersCount: members.length,
        upcomingSessionsCount: futureSessions.length,
        riskAlertsCount: facilitatorRiskAlerts.length,
        abandonmentAlertsCount: facilitatorAbandonmentAlerts.length,
      },
      circles: circles.map((circle) => ({
        id: circle.id,
        nombre: circle.nombre,
        tema: circle.tema,
        estado: circle.estado,
        members: members
          .filter((member) => member.circleId === circle.id)
          .map((member) => ({ ...member })),
        upcomingSessions: sessions
          .filter(
            (session) =>
              session.circleId === circle.id &&
              new Date(session.fechaProgramada) >= reference &&
              session.estado !== 'cancelada'
          )
          .map((session) => ({ ...session })),
      })),
      upcomingSessions: futureSessions.map((session) => ({ ...session })),
      alerts: {
        risk: facilitatorRiskAlerts,
        abandonment: facilitatorAbandonmentAlerts,
      },
    };
  }

  return {
    getDashboard,
  };
}

module.exports = {
  createFacilitatorDashboardService,
};
