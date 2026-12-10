const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const {
  createEmailNotificationService,
  renderEmailTemplate,
  normalizeEmail,
  VALID_TYPES,
} = require('../apps/api/src/email-notifications.cjs');

test('genera templates HTML y texto para los recordatorios principales', () => {
  const sessionTemplate = renderEmailTemplate('session-reminder', {
    sessionTitle: 'Sesión de apoyo',
    scheduledAt: '2026-12-10T18:00:00.000Z',
  });
  assert.equal(sessionTemplate.subject, 'Recordatorio de sesión');
  assert.match(sessionTemplate.text, /Sesión de apoyo/);
  assert.match(sessionTemplate.html, /Sesión de apoyo/);

  const weeklyTemplate = renderEmailTemplate('weekly-summary', {
    sessions: [{ title: 'Sesión semanal' }],
    resources: [{ title: 'Guía de límites' }],
    question: '¿Qué necesitas esta semana?',
  });
  assert.match(weeklyTemplate.html, /Resumen semanal/);
  assert.match(weeklyTemplate.text, /Pregunta de la semana/);

  const alertTemplate = renderEmailTemplate('wellbeing-alert', {
    message: 'Conviene revisar el descanso.',
  });
  assert.match(alertTemplate.html, /descanso/);
});

test('valida destinatarios y registra entregas reales o en cola', () => {
  let sentPayload = null;
  const service = createEmailNotificationService({
    sendEmail: (payload) => {
      sentPayload = payload;
    },
  });

  const delivery = service.sendSessionReminder({
    to: ' cuidador@example.com ',
    sessionTitle: 'Sesión de apoyo',
    scheduledAt: '2026-12-10T18:00:00.000Z',
  });
  assert.equal(delivery.status, 'sent');
  assert.equal(delivery.to, 'cuidador@example.com');
  assert.equal(sentPayload.to, 'cuidador@example.com');
  assert.equal(service.listDeliveries().length, 1);

  assert.throws(
    () => service.sendEmailNotification({ to: 'invalid', type: 'session-reminder' }),
    /email/
  );
  assert.throws(
    () => renderEmailTemplate('unsupported'),
    /tipo/
  );
});

test('normaliza tipos conocidos y utilidades web', async () => {
  assert.equal(VALID_TYPES.has('weekly-summary'), true);
  assert.equal(normalizeEmail(' Cuidador@Example.COM '), 'cuidador@example.com');

  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/email-notifications-utils.js')
  ).href;
  const {
    normalizeEmailRecipient,
    buildEmailPreview,
  } = await import(helperUrl);

  assert.equal(normalizeEmailRecipient(' cuidador@example.com '), 'cuidador@example.com');
  assert.equal(
    buildEmailPreview('session-reminder').subject,
    'Recordatorio de sesión'
  );
});
