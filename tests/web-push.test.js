const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const fs = require('node:fs');

const {
  createWebPushService,
  normalizeSubscription,
  VALID_CATEGORIES,
} = require('../apps/api/src/web-push.cjs');

test('registra una suscripción push y envía recordatorios', () => {
  const service = createWebPushService();
  const subscription = service.subscribe('user-1', {
    endpoint: 'https://push.example.test/subscription/1',
    keys: {
      p256dh: 'p256dh-key',
      auth: 'auth-key',
    },
  });

  assert.equal(subscription.enabled, true);
  assert.equal(service.getSubscription('user-1').endpoint, subscription.endpoint);
  assert.equal(service.unsubscribe('user-1').enabled, false);

  const sessionReminder = service.buildReminder('session', {
    sessionTitle: 'Sesión de apoyo',
  });
  assert.equal(sessionReminder.title, 'Sesión próxima');
  assert.equal(service.notify('user-1', sessionReminder).delivered, false);
});

test('valida suscripciones, categorías y payloads', () => {
  assert.equal(VALID_CATEGORIES.has('check-in'), true);
  assert.throws(
    () => normalizeSubscription({ endpoint: 'missing-keys' }),
    /claves/
  );

  const service = createWebPushService();
  assert.throws(
    () => service.notify('user-1', { title: 'Aviso', body: 'Texto', category: 'invalid' }),
    /categoría/
  );
  assert.throws(
    () => service.buildReminder('unknown'),
    /tipo/
  );
});

test('el service worker y utilidades web están disponibles', async () => {
  const repoRoot = path.resolve(__dirname, '..');
  const serviceWorker = fs.readFileSync(
    path.join(repoRoot, 'apps/web/public/sw.js'),
    'utf8'
  );
  assert.match(serviceWorker, /addEventListener\('push'/);
  assert.match(serviceWorker, /notificationclick/);

  const helperUrl = pathToFileURL(
    path.resolve(repoRoot, 'apps/web/src/web-push-utils.js')
  ).href;
  const { buildNotificationPayload } = await import(helperUrl);
  assert.equal(buildNotificationPayload('check-in').body, '¿Cómo te sientes hoy?');
});
