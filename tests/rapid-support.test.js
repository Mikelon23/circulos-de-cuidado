const test = require('node:test');
const assert = require('node:assert/strict');

const { createCircleService } = require('../apps/api/src/circles.cjs');
const { createCircleMemberService } = require('../apps/api/src/circle-members.cjs');
const { createRapidSupportService } = require('../apps/api/src/rapid-support.cjs');

test('notifica a todos los miembros activos excepto quien pide apoyo', () => {
  const circleService = createCircleService();
  const memberService = createCircleMemberService();
  const circle = circleService.createCircle({
    nombre: 'Círculo de apoyo',
    capacidadMinima: 2,
    capacidadMaxima: 8,
  });
  memberService.createMember({
    circleId: circle.id,
    usuarioId: 'user-1',
    estado: 'activo',
  });
  memberService.createMember({
    circleId: circle.id,
    usuarioId: 'user-2',
    estado: 'activo',
  });
  memberService.createMember({
    circleId: circle.id,
    usuarioId: 'user-3',
    estado: 'activo',
  });
  const service = createRapidSupportService({ circleService, memberService });

  const request = service.createRequest(circle.id, 'user-1', {
    note: 'Necesito hablar con calma.',
  });

  assert.equal(request.status, 'open');
  assert.equal(request.recipients.length, 2);
  assert.deepEqual(
    request.recipients.map((recipient) => recipient.userId).sort(),
    ['user-2', 'user-3']
  );
  assert.equal(service.getRequestsForUser('user-2').length, 1);
});

test('valida pertenencia, contenido y respuestas dirigidas', () => {
  const circleService = createCircleService();
  const memberService = createCircleMemberService();
  const circle = circleService.createCircle({
    nombre: 'Círculo privado',
    capacidadMinima: 1,
    capacidadMaxima: 8,
  });
  const service = createRapidSupportService({ circleService, memberService });

  assert.throws(
    () => service.createRequest(circle.id, 'user-1'),
    /miembro activo/
  );

  memberService.createMember({
    circleId: circle.id,
    usuarioId: 'user-1',
    estado: 'activo',
  });
  assert.throws(
    () => service.createRequest(circle.id, 'user-1'),
    /miembros activos/
  );

  memberService.createMember({
    circleId: circle.id,
    usuarioId: 'user-2',
    estado: 'activo',
  });
  assert.throws(
    () =>
      service.createRequest(circle.id, 'user-1', {
        note: 'x'.repeat(501),
      }),
    /500 caracteres/
  );
});

test('permite responder solo si la solicitud está dirigida al usuario', () => {
  const circleService = createCircleService();
  const memberService = createCircleMemberService();
  const circle = circleService.createCircle({
    nombre: 'Círculo',
    capacidadMinima: 2,
    capacidadMaxima: 8,
  });
  memberService.createMember({ circleId: circle.id, usuarioId: 'user-1', estado: 'activo' });
  memberService.createMember({ circleId: circle.id, usuarioId: 'user-2', estado: 'activo' });
  const service = createRapidSupportService({ circleService, memberService });
  const request = service.createRequest(circle.id, 'user-1');

  assert.throws(
    () => service.respondToRequest(request.id, 'user-1'),
    /no está dirigida/
  );
  const responded = service.respondToRequest(request.id, 'user-2');
  assert.equal(responded.status, 'responded');
  assert.equal(responded.recipients[0].status, 'responded');
});
