const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createFacilitatorService } = require('../apps/api/src/facilitators.cjs');
const {
  createFacilitatorSupervisionService,
  VALID_STATES,
} = require('../apps/api/src/facilitator-supervision.cjs');

test('agenda una supervisión mensual para facilitadores participantes', () => {
  const facilitatorService = createFacilitatorService();
  facilitatorService.createFacilitator({ usuarioId: 'facilitator-1', activo: true });
  facilitatorService.createFacilitator({ usuarioId: 'facilitator-2', activo: true });
  const supervision = createFacilitatorSupervisionService({ facilitatorService });

  const session = supervision.createSession({
    creatorId: 'facilitator-1',
    titulo: 'Supervisión mensual',
    fecha: '2030-12-12T18:00:00.000Z',
    duracionMinutos: 60,
    participantes: ['facilitator-2'],
  });
  assert.equal(session.estado, 'programada');
  assert.ok(session.participantes.includes('facilitator-1'));
  assert.ok(session.participantes.includes('facilitator-2'));
  assert.ok(session.roomName.startsWith('supervision-'));
  assert.equal(supervision.listSessions('facilitator-2').length, 1);
});

test('valida facilitadores, duración y permisos de estado', () => {
  const facilitatorService = createFacilitatorService();
  facilitatorService.createFacilitator({ usuarioId: 'facilitator-1', activo: true });
  const supervision = createFacilitatorSupervisionService({ facilitatorService });

  assert.throws(
    () =>
      supervision.createSession({
        creatorId: 'facilitator-unknown',
        titulo: 'Supervisión',
        fecha: '2030-12-12T18:00:00.000Z',
      }),
    /[Pp]erfil de facilitador/
  );

  assert.throws(
    () =>
      supervision.createSession({
        creatorId: 'facilitator-1',
        titulo: 'Supervisión',
        fecha: '2030-12-12T18:00:00.000Z',
        duracionMinutos: 10,
      }),
    /duración/
  );
});

test('cambia estado solo desde el creador y valida estados conocidos', () => {
  const facilitatorService = createFacilitatorService();
  facilitatorService.createFacilitator({ usuarioId: 'facilitator-1', activo: true });
  facilitatorService.createFacilitator({ usuarioId: 'facilitator-2', activo: true });
  const supervision = createFacilitatorSupervisionService({ facilitatorService });
  const session = supervision.createSession({
    creatorId: 'facilitator-1',
    titulo: 'Supervisión',
    fecha: '2030-12-12T18:00:00.000Z',
    participantes: ['facilitator-2'],
  });

  assert.throws(
    () => supervision.updateState(session.id, 'facilitator-2', 'en_curso'),
    /quien creó/
  );
  assert.equal(
    supervision.updateState(session.id, 'facilitator-1', 'en_curso').estado,
    'en_curso'
  );
  assert.equal(VALID_STATES.has('finalizada'), true);
});

test('las utilidades web normalizan una supervisión', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/facilitator-supervision-utils.js')
  ).href;
  const {
    normalizeSupervisionInput,
    buildSupervisionRoomUrl,
  } = await import(helperUrl);

  assert.deepEqual(
    normalizeSupervisionInput({
      titulo: '  Supervisión mensual  ',
      fecha: '2030-12-12T18:00',
      duracionMinutos: 60,
      participantes: ['facilitator-2', 'facilitator-2'],
    }),
    {
      titulo: 'Supervisión mensual',
      fecha: '2030-12-12T18:00',
      duracionMinutos: 60,
      participantes: ['facilitator-2'],
    }
  );
  assert.equal(
    buildSupervisionRoomUrl('supervision-1234'),
    '/sala?room=supervision-1234'
  );
});
