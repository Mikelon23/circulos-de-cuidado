const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const {
  createWeeklyQuestionService,
  getWeekKey,
  WEEKLY_QUESTIONS,
} = require('../apps/api/src/weekly-questions.cjs');

test('expone una pregunta semanal rotativa y respuestas visibles', () => {
  let now = Date.parse('2026-11-30T12:00:00.000Z');
  const service = createWeeklyQuestionService({ now: () => now });
  const current = service.getCurrentQuestion();

  assert.ok(WEEKLY_QUESTIONS.includes(current.pregunta));
  assert.equal(current.weekKey, getWeekKey(now));

  const answer = service.addAnswer({
    contenido: 'Necesito permiso para descansar sin culpa.',
  });
  assert.equal(answer.authorLabel, 'Cuidador anónimo');
  assert.equal(service.listAnswers().length, 1);
  assert.equal(service.listAnswers()[0].contenido, answer.contenido);
});

test('rota en semanas consecutivas y rechaza respuestas vacías o largas', () => {
  let now = Date.parse('2026-11-30T12:00:00.000Z');
  const service = createWeeklyQuestionService({ now: () => now });
  const first = service.getCurrentQuestion();

  now = Date.parse('2026-12-07T12:00:00.000Z');
  const second = service.getCurrentQuestion();
  assert.notEqual(first.pregunta, second.pregunta);

  assert.throws(() => service.addAnswer({ contenido: '' }), /obligatoria/);
  assert.throws(
    () => service.addAnswer({ contenido: 'x'.repeat(1001) }),
    /1000 caracteres/
  );
});

test('las utilidades web normalizan respuestas y fechas', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/weekly-question-utils.js')
  ).href;
  const {
    normalizeWeeklyAnswer,
    formatWeeklyQuestionDate,
  } = await import(helperUrl);

  assert.equal(normalizeWeeklyAnswer('  Una reflexión breve  '), 'Una reflexión breve');
  assert.throws(() => normalizeWeeklyAnswer(''), /obligatoria/);
  assert.equal(formatWeeklyQuestionDate('2026-11-30T12:00:00.000Z'), '30 nov');
});
