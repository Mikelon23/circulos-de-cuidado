const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createSessionService } = require('../apps/api/src/sessions.cjs');
const { createResourceLibraryService } = require('../apps/api/src/resource-library.cjs');
const { createWeeklyQuestionService } = require('../apps/api/src/weekly-questions.cjs');
const { createNewsletterService, escapeHtml } = require('../apps/api/src/newsletter.cjs');

function createUserService() {
  return {
    getUserById(id) {
      return id === 'user-1'
        ? { id, email: 'cuidador@example.com', nombreVisible: 'Cuidador' }
        : null;
    },
  };
}

test('genera preview semanal con sesiones, recursos y pregunta', () => {
  const sessionService = createSessionService();
  sessionService.createSession({
    circleId: 'circle-1',
    titulo: 'Sesión de apoyo',
    fechaProgramada: '2026-12-08T18:00:00.000Z',
    duracionMinutos: 60,
  });
  const resourceLibrary = createResourceLibraryService();
  const weeklyQuestion = createWeeklyQuestionService({
    now: () => Date.parse('2026-12-07T12:00:00.000Z'),
  });
  const newsletter = createNewsletterService({
    userService: createUserService(),
    sessionService,
    resourceLibraryService: resourceLibrary,
    weeklyQuestionService: weeklyQuestion,
  });

  const preview = newsletter.previewNewsletter(
    'user-1',
    '2026-12-07T12:00:00.000Z'
  );
  assert.equal(preview.content.sessions.length, 1);
  assert.ok(preview.content.resources.length >= 1);
  assert.ok(preview.template.subject.includes('Newsletter'));
  assert.ok(preview.template.html.includes('Próximas sesiones'));
  assert.ok(preview.template.text.includes('Pregunta de la semana'));
});

test('suscribe, desuscribe y automatiza el envío sin exponer contenido a terceros', () => {
  const newsletter = createNewsletterService({
    userService: createUserService(),
    sessionService: createSessionService(),
    resourceLibraryService: createResourceLibraryService(),
    weeklyQuestionService: createWeeklyQuestionService(),
  });

  assert.equal(newsletter.subscribe('user-1').enabled, true);
  assert.equal(newsletter.getSubscription('user-1').email, 'cuidador@example.com');
  const sent = newsletter.sendWeeklyNewsletter('2026-12-07T12:00:00.000Z');
  assert.equal(sent.recipientCount, 1);
  assert.equal(sent.recipients[0], 'cuidador@example.com');

  assert.equal(newsletter.unsubscribe('user-1').enabled, false);
  const secondSent = newsletter.sendWeeklyNewsletter('2026-12-14T12:00:00.000Z');
  assert.equal(secondSent.recipientCount, 0);
  assert.equal(newsletter.listDeliveries().length, 2);
});

test('escapa HTML y rechaza usuarios o servicios inválidos', () => {
  assert.equal(escapeHtml('<hola & "mundo">'), '&lt;hola &amp; &quot;mundo&quot;&gt;');
  assert.throws(
    () => createNewsletterService({}),
    /servicio de usuarios/
  );

  const newsletter = createNewsletterService({
    userService: createUserService(),
    sessionService: createSessionService(),
    resourceLibraryService: createResourceLibraryService(),
    weeklyQuestionService: createWeeklyQuestionService(),
  });
  assert.throws(() => newsletter.subscribe('desconocido'), /Usuario no encontrado/);
});

test('las utilidades web formatean el período y normalizan preview', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/newsletter-utils.js')
  ).href;
  const {
    formatNewsletterDateRange,
    normalizeNewsletterPreview,
  } = await import(helperUrl);

  assert.ok(formatNewsletterDateRange(
    '2026-12-07T12:00:00.000Z',
    '2026-12-14T12:00:00.000Z'
  ).includes('7'));
  assert.equal(
    normalizeNewsletterPreview({ sessions: null }).sessions.length,
    0
  );
});
