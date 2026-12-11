const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const {
  createDoNotDisturbService,
  normalizeTime,
  timeToMinutes,
} = require('../apps/api/src/do-not-disturb.cjs');

test('silencia notificaciones dentro de una ventana nocturna', () => {
  const service = createDoNotDisturbService();
  service.updateSettings('user-1', {
    enabled: true,
    startTime: '22:00',
    endTime: '07:00',
  });

  assert.equal(service.isMuted('user-1', '2026-12-10T23:30:00'), true);
  assert.equal(service.isMuted('user-1', '2026-12-10T06:30:00'), true);
  assert.equal(service.isMuted('user-1', '2026-12-10T12:00:00'), false);
  assert.deepEqual(service.getSettings('user-1'), {
    enabled: true,
    startTime: '22:00',
    endTime: '07:00',
  });
});

test('valida horarios y permite desactivar el modo', () => {
  const service = createDoNotDisturbService();
  assert.throws(
    () => service.updateSettings('user-1', { startTime: '25:00' }),
    /HH:mm/
  );
  assert.equal(normalizeTime('09:30', 'Hora'), '09:30');
  assert.equal(timeToMinutes('09:30'), 570);

  service.updateSettings('user-1', { enabled: false });
  assert.equal(service.isMuted('user-1', '2026-12-10T23:30:00'), false);
});

test('las utilidades web calculan ventanas diurnas y nocturnas', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/do-not-disturb-utils.js')
  ).href;
  const { isDoNotDisturbActive, normalizeDndTime } = await import(helperUrl);

  assert.equal(normalizeDndTime('08:15'), '08:15');
  assert.equal(
    isDoNotDisturbActive(
      { enabled: true, startTime: '22:00', endTime: '07:00' },
      '2026-12-10T23:00:00'
    ),
    true
  );
  assert.equal(
    isDoNotDisturbActive(
      { enabled: true, startTime: '09:00', endTime: '17:00' },
      '2026-12-10T12:00:00'
    ),
    true
  );
});
