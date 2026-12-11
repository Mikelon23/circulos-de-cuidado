const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createCheckInEmotionalService } = require('../apps/api/src/check-ins.cjs');
const { createDoNotDisturbService } = require('../apps/api/src/do-not-disturb.cjs');
const { createNotificationPreferencesService } = require('../apps/api/src/notification-preferences.cjs');
const {
  createEmpathicNudgesService,
  daysBetween,
} = require('../apps/api/src/empathic-nudges.cjs');

test('genera un nudge empático después de tres días sin check-in', () => {
  const checkInService = createCheckInEmotionalService();
  checkInService.createCheckIn({
    usuarioId: 'user-1',
    pregunta: '¿Cómo te sientes hoy?',
    escala: 7,
    respondidoEn: '2026-12-07T12:00:00.000Z',
  });
  const preferences = createNotificationPreferencesService();
  const dnd = createDoNotDisturbService();
  const nudges = createEmpathicNudgesService({
    checkInService,
    preferencesService: preferences,
    doNotDisturbService: dnd,
  });

  const nudge = nudges.getNudge('user-1', {
    now: '2026-12-10T12:00:00.000Z',
  });
  assert.equal(nudge.elapsedDays, 3);
  assert.equal(nudge.message, 'Hace 3 días que no haces check-in. ¿Todo bien?');
  assert.equal(daysBetween('2026-12-10T12:00:00.000Z', '2026-12-07T12:00:00.000Z'), 3);
});

test('respeta preferencias y modo no molestar', () => {
  const checkInService = createCheckInEmotionalService();
  checkInService.createCheckIn({
    usuarioId: 'user-1',
    pregunta: '¿Cómo te sientes hoy?',
    escala: 5,
    respondidoEn: '2026-12-01T12:00:00.000Z',
  });
  const preferences = createNotificationPreferencesService();
  preferences.updatePreferences('user-1', {
    push: { checkins: false },
  });
  const dnd = createDoNotDisturbService();
  dnd.updateSettings('user-1', {
    enabled: true,
    startTime: '22:00',
    endTime: '07:00',
  });
  const nudges = createEmpathicNudgesService({
    checkInService,
    preferencesService: preferences,
    doNotDisturbService: dnd,
  });

  assert.equal(
    nudges.getNudge('user-1', { now: '2026-12-10T12:00:00.000Z' }),
    null
  );
});

test('permite descartar el nudge y no lo repite el mismo día', () => {
  const checkInService = createCheckInEmotionalService();
  const nudges = createEmpathicNudgesService({ checkInService });
  const nudge = nudges.getNudge('user-1', {
    now: '2026-12-10T12:00:00.000Z',
  });
  assert.equal(nudge.elapsedDays, 3);
  assert.equal(
    nudges.dismissNudge('user-1', nudge.id, '2026-12-10T12:00:00.000Z').dismissed,
    true
  );
  assert.equal(
    nudges.getNudge('user-1', { now: '2026-12-10T18:00:00.000Z' }),
    null
  );
});

test('la utilidad web genera el mensaje empático', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/empathic-nudges-utils.js')
  ).href;
  const { buildEmpathicNudge } = await import(helperUrl);
  assert.equal(buildEmpathicNudge(2), null);
  assert.equal(buildEmpathicNudge(3), 'Hace 3 días que no haces check-in. ¿Todo bien?');
  assert.equal(buildEmpathicNudge(5), 'Hace 5 días que no haces check-in. ¿Todo bien?');
});
