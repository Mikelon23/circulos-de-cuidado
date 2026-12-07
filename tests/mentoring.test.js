const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createFacilitatorService } = require('../apps/api/src/facilitators.cjs');
const { createMentoringService } = require('../apps/api/src/mentoring.cjs');

test('crea una solicitud privada y permite confirmarla con sala Jitsi', () => {
  const facilitatorService = createFacilitatorService();
  const facilitator = facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    experienciaYears: 4,
    especialidades: ['bienestar'],
    activo: true,
  });
  const mentoring = createMentoringService({ facilitatorService });

  const request = mentoring.createRequest({
    caregiverId: 'caregiver-1',
    facilitatorId: facilitator.id,
    topic: 'Gestionar culpa y descanso',
    preferredAt: '2030-12-10T18:00:00.000Z',
  });
  assert.equal(request.status, 'pending');
  assert.equal(mentoring.listRequests('caregiver-1', 'cuidador').length, 1);

  const confirmed = mentoring.confirmRequest(
    request.id,
    'facilitator-1',
    'facilitador',
    '2030-12-10T18:30:00.000Z'
  );
  assert.equal(confirmed.status, 'confirmed');
  assert.equal(confirmed.roomName, `mentoria-${request.id.slice(0, 8)}`);
  assert.equal(
    mentoring.listRequests('facilitator-1', 'facilitador')[0].id,
    request.id
  );
});

test('valida facilitador, duración y permisos de confirmación', () => {
  const facilitatorService = createFacilitatorService();
  const facilitator = facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    especialidades: ['bienestar'],
    activo: true,
  });
  const mentoring = createMentoringService({ facilitatorService });

  assert.throws(
    () =>
      mentoring.createRequest({
        caregiverId: 'caregiver-1',
        facilitatorId: 'inexistente',
        topic: 'Tema',
        preferredAt: '2030-12-10T18:00:00.000Z',
      }),
    /Facilitador/
  );
  assert.throws(
    () =>
      mentoring.createRequest({
        caregiverId: 'caregiver-1',
        facilitatorId: facilitator.id,
        topic: 'Tema',
        preferredAt: '2030-12-10T18:00:00.000Z',
        durationMinutes: 10,
      }),
    /duración/
  );
});

test('permite cancelar una solicitud solo al participante o facilitador asignado', () => {
  const facilitatorService = createFacilitatorService();
  const facilitator = facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    activo: true,
  });
  const mentoring = createMentoringService({ facilitatorService });
  const request = mentoring.createRequest({
    caregiverId: 'caregiver-1',
    facilitatorId: facilitator.id,
    topic: 'Tema',
    preferredAt: '2030-12-10T18:00:00.000Z',
  });

  assert.throws(
    () => mentoring.cancelRequest(request.id, 'otro', 'cuidador'),
    /permiso/
  );
  assert.equal(
    mentoring.cancelRequest(request.id, 'caregiver-1', 'cuidador').status,
    'cancelled'
  );
});

test('las utilidades web normalizan la solicitud y generan una URL segura', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/mentoring-utils.js')
  ).href;
  const { normalizeMentoringInput, buildMentoringRoomUrl } = await import(helperUrl);

  assert.deepEqual(
    normalizeMentoringInput({
      facilitatorId: ' facilitator-1 ',
      topic: ' Conversación privada ',
      preferredAt: '2030-12-10T18:00',
      durationMinutes: 45,
    }),
    {
      facilitatorId: 'facilitator-1',
      topic: 'Conversación privada',
      preferredAt: '2030-12-10T18:00',
      durationMinutes: 45,
    }
  );
  assert.equal(
    buildMentoringRoomUrl('mentoria-1234'),
    '/sala?room=mentoria-1234'
  );
});
