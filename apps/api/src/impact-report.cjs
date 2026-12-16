function average(values) {
  if (!values.length) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function createImpactReportService({
  circleService,
  memberService,
  sessionService,
  attendanceService,
  checkInService,
  riskAlertService,
  professionalResourcesService,
} = {}) {
  if (!circleService || typeof circleService.listCircles !== 'function') {
    throw new Error('Se requiere un servicio de círculos válido');
  }
  if (!memberService || typeof memberService.listMembers !== 'function') {
    throw new Error('Se requiere un servicio de miembros válido');
  }
  if (!sessionService || typeof sessionService.listSessions !== 'function') {
    throw new Error('Se requiere un servicio de sesiones válido');
  }
  if (!attendanceService || typeof attendanceService.getSessionAttendance !== 'function') {
    throw new Error('Se requiere un servicio de asistencia válido');
  }
  if (!checkInService || typeof checkInService.listCheckIns !== 'function') {
    throw new Error('Se requiere un servicio de check-ins válido');
  }

  function getReport(options = {}) {
    const reference = options.now ? new Date(options.now) : new Date();
    if (Number.isNaN(reference.getTime())) {
      throw new Error('La fecha de referencia no es válida');
    }
    const start = new Date(reference);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - 29);

    const checkInsResult = checkInService.listCheckIns();

    function buildReport(checkIns) {
      const circles = circleService.listCircles();
      const activeCircles = circles.filter((circle) => circle.estado === 'activo');
      const members = memberService.listMembers();
      const activeMembers = members.filter((member) => member.estado === 'activo');
      const sessions = sessionService.listSessions();
      const recentSessions = sessions.filter((session) => {
        const date = new Date(session.fechaProgramada);
        return (
          !Number.isNaN(date.getTime()) &&
          date >= start &&
          date <= reference &&
          session.estado !== 'cancelada'
        );
      });

      let attendedRecords = 0;
      let participationRecords = 0;
      for (const session of recentSessions) {
        const memberIds = members
          .filter((member) => member.circleId === session.circleId)
          .map((member) => member.usuarioId);
        const attendance = attendanceService.getSessionAttendance(session.id, memberIds);
        attendedRecords += attendance.filter((record) => record.attended).length;
        participationRecords += attendance.reduce(
          (total, record) => total + Number(record.participationCount || 0),
          0
        );
      }

      const recentCheckIns = checkIns.filter((checkIn) => {
        const date = new Date(checkIn.respondidoEn || checkIn.createdAt);
        return !Number.isNaN(date.getTime()) && date >= start && date <= reference;
      });
      const checkInAverage = average(
        recentCheckIns
          .map((checkIn) => Number(checkIn.escala))
          .filter((score) => Number.isFinite(score))
      );

      const uniqueConnections = new Set();
      for (const circle of activeCircles) {
        const circleMembers = activeMembers
          .filter((member) => member.circleId === circle.id)
          .map((member) => member.usuarioId);
        for (const memberId of circleMembers) {
          for (const connectionId of circleMembers) {
            if (memberId !== connectionId) {
              uniqueConnections.add([memberId, connectionId].sort().join(':'));
            }
          }
        }
      }
      const riskAlerts = riskAlertService?.getRiskAlerts?.() || [];
      const referralCount = professionalResourcesService?.listResources?.({}).length || 0;

      const retentionRate =
        activeMembers.length === 0
          ? 0
          : recentSessions.length === 0
            ? 100
            : Number(
                (
                  (attendedRecords / Math.max(1, activeMembers.length * recentSessions.length)) *
                  100
                ).toFixed(1)
              );

      return {
        period: {
          start: start.toISOString(),
          end: reference.toISOString(),
        },
        metrics: {
          activeCircles: activeCircles.length,
          activeMembers: activeMembers.length,
          sessionsHeld: recentSessions.length,
          attendanceRecords: attendedRecords,
          participationRecords,
          checkInAverage: checkInAverage === null ? null : Number(checkInAverage.toFixed(1)),
          burnoutReduction:
            checkInAverage === null
              ? null
              : Number(Math.max(0, ((checkInAverage - 4) / 6) * 100).toFixed(1)),
          retentionRate,
          connectionsFormed: uniqueConnections.size,
          riskAlertsCount: riskAlerts.length,
          referralResourcesAvailable: referralCount,
        },
      };
    }

    return checkInsResult && typeof checkInsResult.then === 'function'
      ? checkInsResult.then(buildReport)
      : buildReport(checkInsResult);
  }

  return {
    getReport,
  };
}

module.exports = {
  createImpactReportService,
};
