const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createCircleService } = require('../apps/api/src/circles.cjs');
const { createCircleMemberService } = require('../apps/api/src/circle-members.cjs');
const { createSessionService } = require('../apps/api/src/sessions.cjs');
const { createAttendanceService } = require('../apps/api/src/attendance.cjs');
const { createCheckInEmotionalService } = require('../apps/api/src/check-ins.cjs');
const { createProfessionalResourcesService } = require('../apps/api/src/professional-resources.cjs');
const { createImpactReportService } = require('../apps/api/src/impact-report.cjs');

test('genera métricas agregadas de impacto', () => {
  const circleService = createCircleService();
  const memberService = createCircleMemberService();
  const sessionService = createSessionService();
  const checkInService = createCheckInEmotionalService();

  const circle = circleService.createCircle({
    nombre: 'Círculo impacto',
    capacidadMinima: 2,
    capacidadMaxima: 8,
  });
  memberService.createMember({
    circleId: circle.id,
    usuarioId: 'caregiver-1',
    estado: 'activo',
  });
  memberService.createMember({
    circleId: circle.id,
    usuarioId: 'caregiver-2',
    estado: 'activo',
  });
  const session = sessionService.createSession({
    circleId: circle.id,
    titulo: 'Sesión reciente',
    fechaProgramada: '2026-12-10T18:00:00.000Z',
    duracionMinutos: 60,
  });
  const attendance = createAttendanceService({
    getSession: (id) => sessionService.getSession(id),
  });
  attendance.recordJoin(session.id, 'caregiver-1');
  attendance.recordJoin(session.id, 'caregiver-2');
  checkInService.createCheckIn({
    usuarioId: 'caregiver-1',
    pregunta: '¿Cómo te sientes hoy?',
    escala: 7,
    respondidoEn: '2026-12-10T12:00:00.000Z',
  });

  const reportService = createImpactReportService({
    circleService,
    memberService,
    sessionService,
    attendanceService: attendance,
    checkInService,
    professionalResourcesService: createProfessionalResourcesService(),
  });
  const report = reportService.getReport({
    now: '2026-12-12T20:00:00.000Z',
  });

  assert.equal(report.metrics.activeCircles, 1);
  assert.equal(report.metrics.activeMembers, 2);
  assert.equal(report.metrics.sessionsHeld, 1);
  assert.equal(report.metrics.attendanceRecords, 2);
  assert.equal(report.metrics.checkInAverage, 7);
  assert.ok(report.metrics.connectionsFormed >= 1);
  assert.ok(report.metrics.referralResourcesAvailable >= 1);
});

test('devuelve ceros seguros sin datos recientes', () => {
  const reportService = createImpactReportService({
    circleService: createCircleService(),
    memberService: createCircleMemberService(),
    sessionService: createSessionService(),
    attendanceService: createAttendanceService({
      getSession: (id) => ({ id }),
    }),
    checkInService: createCheckInEmotionalService(),
  });
  const report = reportService.getReport({
    now: '2026-12-12T20:00:00.000Z',
  });

  assert.equal(report.metrics.activeCircles, 0);
  assert.equal(report.metrics.checkInAverage, null);
  assert.equal(report.metrics.retentionRate, 0);
  assert.equal(report.metrics.connectionsFormed, 0);
});

test('las utilidades web formatean porcentajes y promedios', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/impact-report-utils.js')
  ).href;
  const {
    formatImpactPercentage,
    formatImpactAverage,
  } = await import(helperUrl);
  assert.equal(formatImpactPercentage(75), '75.0%');
  assert.equal(formatImpactAverage(6.2), '6.2 / 10');
  assert.equal(formatImpactAverage(null), 'Sin datos');
});
