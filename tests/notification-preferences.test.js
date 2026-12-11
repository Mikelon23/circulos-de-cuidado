const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const {
  createNotificationPreferencesService,
  VALID_FREQUENCIES,
  VALID_CATEGORIES,
} = require('../apps/api/src/notification-preferences.cjs');

test('crea preferencias predeterminadas y permite actualizar canales', () => {
  const service = createNotificationPreferencesService();
  const initial = service.getPreferences('user-1');

  assert.equal(initial.frequency, 'diaria');
  assert.equal(initial.push.sessions, true);
  assert.equal(initial.email.newsletter, true);

  const updated = service.updatePreferences('user-1', {
    push: { sessions: false, checkins: false },
    email: { newsletter: false },
    frequency: 'semanal',
  });
  assert.equal(updated.push.sessions, false);
  assert.equal(updated.email.newsletter, false);
  assert.equal(updated.frequency, 'semanal');
  assert.equal(service.shouldNotify('user-1', 'push', 'sessions'), false);
  assert.equal(service.shouldNotify('user-1', 'email', 'wellbeing'), true);
});

test('valida frecuencia, categorías y tipos booleanos', () => {
  const service = createNotificationPreferencesService();

  assert.equal(VALID_FREQUENCIES.has('inmediata'), true);
  assert.equal(VALID_CATEGORIES.includes('checkins'), true);
  assert.throws(
    () => service.updatePreferences('user-1', { frequency: 'mensual' }),
    /frecuencia/
  );
  assert.throws(
    () => service.updatePreferences('user-1', { push: { sessions: 'si' } }),
    /booleana/
  );
  assert.throws(
    () => service.shouldNotify('user-1', 'sms', 'sessions'),
    /canal/
  );
});

test('las utilidades web normalizan el panel de preferencias', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/notification-preferences-utils.js')
  ).href;
  const {
    NOTIFICATION_CATEGORIES,
    normalizeNotificationPreferences,
  } = await import(helperUrl);

  assert.equal(NOTIFICATION_CATEGORIES.length, 5);
  const normalized = normalizeNotificationPreferences({
    frequency: 'mensual',
    push: { sessions: false },
  });
  assert.equal(normalized.frequency, 'diaria');
  assert.equal(normalized.push.sessions, false);
  assert.equal(normalized.email.sessions, true);
});
