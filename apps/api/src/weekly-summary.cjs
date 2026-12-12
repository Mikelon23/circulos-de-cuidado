const crypto = require('node:crypto');

function getWeekRange(reference = new Date()) {
  const date = new Date(reference);
  if (Number.isNaN(date.getTime())) {
    throw new Error('La fecha de referencia no es válida');
  }
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return { start, end };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createWeeklySummaryService({
  sessionService,
  messageService,
  wellbeingDashboardService,
  circleService,
  memberService,
  now = () => Date.now(),
} = {}) {
  if (!sessionService || typeof sessionService.listSessions !== 'function') {
    throw new Error('Se requiere un servicio de sesiones válido');
  }
  if (!messageService || typeof messageService.listMessages !== 'function') {
    throw new Error('Se requiere un servicio de mensajes válido');
  }
  if (
    !wellbeingDashboardService ||
    typeof wellbeingDashboardService.getDashboard !== 'function'
  ) {
    throw new Error('Se requiere un servicio de bienestar válido');
  }
  if (!circleService || typeof circleService.getCircle !== 'function') {
    throw new Error('Se requiere un servicio de círculos válido');
  }
  if (!memberService || typeof memberService.listMembers !== 'function') {
    throw new Error('Se requiere un servicio de miembros válido');
  }

  const histories = new Map();

  function assertCircleAccess(circleId, userId, role = 'cuidador') {
    const normalizedCircleId = String(circleId || '').trim();
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedCircleId) {
      throw new Error('El identificador del círculo es obligatorio');
    }
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    circleService.getCircle(normalizedCircleId);
    if (role !== 'admin') {
      const member = memberService
        .listMembers()
        .some(
          (candidate) =>
            candidate.circleId === normalizedCircleId &&
            candidate.usuarioId === normalizedUserId &&
            candidate.estado === 'activo'
        );
      if (!member) {
        throw new Error('Debes ser miembro activo del círculo');
      }
    }
  }

  function getSummary(circleId, userId, options = {}) {
    assertCircleAccess(circleId, userId, options.role);
    const reference = options.now ? new Date(options.now) : new Date(now());
    if (Number.isNaN(reference.getTime())) {
      throw new Error('La fecha de referencia no es válida');
    }
    const { start, end } = getWeekRange(reference);

    const sessions = sessionService
      .listSessions()
      .filter((session) => {
        if (session.circleId !== String(circleId).trim()) return false;
        const date = new Date(session.fechaProgramada);
        return (
          !Number.isNaN(date.getTime()) &&
          date >= start &&
          date <= end &&
          session.estado !== 'cancelada'
        );
      });
    const messages = messageService
      .listMessages({ circleId: String(circleId).trim() })
      .filter((message) => {
        const date = new Date(message.createdAt);
        return (
          !Number.isNaN(date.getTime()) &&
          date >= start &&
          date <= end
        );
      });
    const wellbeing = wellbeingDashboardService.getDashboard(String(userId).trim(), {
      period: 'week',
      now: reference.toISOString(),
    });
    const emotionalAverage = wellbeing.stats.emotionalAverage;

    return {
      circleId: String(circleId).trim(),
      period: {
        start: start.toISOString(),
        end: end.toISOString(),
      },
      sessionsCount: sessions.length,
      messagesCount: messages.length,
      wellbeingAverage:
        emotionalAverage === null || emotionalAverage === undefined
          ? null
          : Number(emotionalAverage.toFixed ? emotionalAverage.toFixed(1) : emotionalAverage),
    };
  }

  function buildSummaryEmail(summary) {
    const wellbeing =
      summary.wellbeingAverage === null
        ? 'sin datos'
        : `${summary.wellbeingAverage}/10`;
    const text = [
      'Resumen semanal de tu círculo',
      '',
      `Esta semana en tu círculo: ${summary.sessionsCount} sesiones, ${summary.messagesCount} mensajes, tu bienestar: ${wellbeing}.`,
      '',
      'Gracias por cuidar y acompañar.',
    ].join('\n');
    const html = [
      '<main>',
      '<h1>Resumen semanal de tu círculo</h1>',
      '<p>',
      `Esta semana en tu círculo: <strong>${summary.sessionsCount} sesiones</strong>, `,
      `<strong>${summary.messagesCount} mensajes</strong>, tu bienestar: <strong>${escapeHtml(wellbeing)}</strong>.`,
      '</p>',
      '<p>Gracias por cuidar y acompañar.</p>',
      '</main>',
    ].join('');
    return {
      subject: 'Resumen semanal de tu círculo',
      text,
      html,
    };
  }

  function generateAndStore(circleId, userId, options = {}) {
    const summary = getSummary(circleId, userId, options);
    const record = {
      id: crypto.randomUUID(),
      ...summary,
      template: buildSummaryEmail(summary),
      generatedAt: new Date(now()).toISOString(),
    };
    const key = `${userId}:${circleId}`;
    const history = histories.get(key) || [];
    history.push(record);
    histories.set(key, history);
    return record;
  }

  function listHistory(circleId, userId) {
    const key = `${userId}:${circleId}`;
    return (histories.get(key) || [])
      .slice()
      .sort((a, b) => new Date(b.generatedAt) - new Date(a.generatedAt))
      .map((record) => ({ ...record, template: { ...record.template } }));
  }

  return {
    getSummary,
    buildSummaryEmail,
    generateAndStore,
    listHistory,
  };
}

module.exports = {
  createWeeklySummaryService,
  getWeekRange,
  escapeHtml,
};
