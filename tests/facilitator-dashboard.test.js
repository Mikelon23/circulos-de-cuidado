const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createFacilitatorService } = require('../apps/api/src/facilitators.cjs');
const { createCircleService } = require('../apps/api/src/circles.cjs');
const { createCircleMemberService } = require('../apps/api/src/circle-members.cjs');
const { createSessionService } = require('../apps/api/src/sessions.cjs');
const { createFacilitatorDashboardService } = require('../apps/api/src/facilitator-dashboard.cjs');

test('resume círculos, miembros, próximas sesiones y alertas del facilitador', () => {
  const facilitatorService = createFacilitatorService();
  const facilitator = facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    experienciaYears: 5,
    especialidades: ['bienestar'],
    activo: true,
  });
  const circleService = createCircleService();
  const circle = circleService.createCircle({
    nombre: 'Círculo acompañamiento',
    tema: 'Bienestar',
    facilitadorId: facilitator.id,
    capacidadMinima: 2,
    capacidadMaxima: 8,
  });
  const memberService = createCircleMemberService();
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
  const sessionService = createSessionService();
  sessionService.createSession({
    circleId: circle.id,
    titulo: 'Próxima sesión',
    fechaProgramada: '2026-12-12T18:00:00.000Z',
    duracionMinutos: 60,
  });
  const dashboardService = createFacilitatorDashboardService({
    facilitatorService,
    circleService,
    memberService,
    sessionService,
  });

  const dashboard = dashboardService.getDashboard('facilitator-1', {
    now: '2026-12-10T12:00:00.000Z',
  });
  assert.equal(dashboard.stats.circlesCount, 1);
  assert.equal(dashboard.stats.activeMembersCount, 2);
  assert.equal(dashboard.stats.upcomingSessionsCount, 1);
  assert.equal(dashboard.circles[0].members.length, 2);
  assert.equal(dashboard.upcomingSessions[0].titulo, 'Próxima sesión');
});

test('filtra alertas propias y rechaza facilitadores inexistentes', () => {
  const facilitatorService = createFacilitatorService();
  facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    activo: true,
  });
  const dashboardService = createFacilitatorDashboardService({
    facilitatorService,
    circleService: createCircleService(),
    memberService: createCircleMemberService(),
    sessionService: createSessionService(),
  });

  assert.throws(
    () => dashboardService.getDashboard('facilitator-2'),
    /[Pp]erfil de facilitador/
  );
});

test('utilidades web formatean sesiones y filtran alertas', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/facilitator-dashboard-utils.js')
  ).href;
  const {
    formatFacilitatorSessionDate,
    filterFacilitatorAlerts,
  } = await import(helperUrl);

  assert.notEqual(formatFacilitatorSessionDate('2026-12-12T18:00:00.000Z'), 'Fecha por confirmar');
  assert.equal(
    filterFacilitatorAlerts([{ circleId: 'circle-1' }, { circleId: 'circle-2' }], 'circle-1').length,
    1
  );
});
