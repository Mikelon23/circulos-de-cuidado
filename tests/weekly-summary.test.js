const test = require('node:test');
const assert = require('node:assert/strict');

const { createCircleService } = require('../apps/api/src/circles.cjs');
const { createCircleMemberService } = require('../apps/api/src/circle-members.cjs');
const { createSessionService } = require('../apps/api/src/sessions.cjs');
const { createMessageService } = require('../apps/api/src/messages.cjs');
const { createCheckInEmotionalService } = require('../apps/api/src/check-ins.cjs');
const { createAttendanceService } = require('../apps/api/src/attendance.cjs');
const { createWellbeingDashboardService } = require('../apps/api/src/wellbeing-dashboard.cjs');
const {
  createWeeklySummaryService,
  getWeekRange,
} = require('../apps/api/src/weekly-summary.cjs');

test('genera resumen semanal con sesiones, mensajes y bienestar', () => {
  const circleService = createCircleService();
  const memberService = createCircleMemberService();
  const sessionService = createSessionService();
  const messageService = createMessageService();
  const checkInService = createCheckInEmotionalService();

  const circle = circleService.createCircle({
    nombre: 'Círculo semanal',
    capacidadMinima: 2,
    capacidadMaxima: 8,
  });
  memberService.createMember({
    circleId: circle.id,
    usuarioId: 'user-1',
    estado: 'activo',
  });
  sessionService.createSession({
    circleId: circle.id,
    titulo: 'Sesión de apoyo',
    fechaProgramada: '2026-12-10T18:00:00.000Z',
    duracionMinutos: 60,
  });
  messageService.createMessage({
    circleId: circle.id,
    usuarioId: 'user-1',
    contenido: 'Gracias por compartir.',
  });
  checkInService.createCheckIn({
    usuarioId: 'user-1',
    pregunta: '¿Cómo te sientes hoy?',
    escala: 6,
    respondidoEn: '2026-12-10T12:00:00.000Z',
  });

  const wellbeing = createWellbeingDashboardService({
    checkInService,
    sessionService,
    attendanceService: createAttendanceService({
      getSession: (id) => sessionService.getSession(id),
    }),
    memberService,
  });
  const summaryService = createWeeklySummaryService({
    sessionService,
    messageService,
    wellbeingDashboardService: wellbeing,
    circleService,
    memberService,
  });

  const summary = summaryService.generateAndStore(circle.id, 'user-1', {
    now: '2026-12-10T20:00:00.000Z',
  });
  assert.equal(summary.sessionsCount, 1);
  assert.equal(summary.messagesCount, 1);
  assert.equal(summary.wellbeingAverage, 6);
  assert.ok(summary.template.subject.includes('Resumen'));
  assert.equal(summaryService.listHistory(circle.id, 'user-1').length, 1);
});

test('bloquea resúmenes de círculos a los que no pertenece el usuario', () => {
  const circleService = createCircleService();
  const memberService = createCircleMemberService();
  const circle = circleService.createCircle({
    nombre: 'Círculo privado',
    capacidadMinima: 2,
    capacidadMaxima: 8,
  });
  const summaryService = createWeeklySummaryService({
    sessionService: createSessionService(),
    messageService: createMessageService(),
    wellbeingDashboardService: {
      getDashboard: () => ({ stats: { emotionalAverage: null } }),
    },
    circleService,
    memberService,
  });

  assert.throws(
    () => summaryService.getSummary(circle.id, 'user-1'),
    /miembro activo/
  );
});

test('calcula un rango semanal válido y formato web', async () => {
  const { start, end } = getWeekRange('2026-12-10T20:00:00.000Z');
  assert.equal(start.getFullYear(), 2026);
  assert.equal(start.getMonth(), 11);
  assert.equal(start.getDate(), 4);
  assert.equal(start.getHours(), 0);
  assert.equal(end.getFullYear(), 2026);
  assert.equal(end.getMonth(), 11);
  assert.equal(end.getDate(), 10);
  assert.equal(end.getHours(), 23);

  const path = require('node:path');
  const { pathToFileURL } = require('node:url');
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/weekly-summary-utils.js')
  ).href;
  const { formatWeeklySummary } = await import(helperUrl);
  assert.equal(
    formatWeeklySummary({
      sessionsCount: 2,
      messagesCount: 12,
      wellbeingAverage: 6.2,
    }),
    'Esta semana en tu círculo: 2 sesiones, 12 mensajes, tu bienestar: 6.2/10.'
  );
});
