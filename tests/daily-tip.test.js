const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const {
  createDailyTipService,
  normalizeDateKey,
  DEFAULT_TIPS,
} = require('../apps/api/src/daily-tips.cjs');

test('devuelve un consejo diario estable para la misma fecha', () => {
  const service = createDailyTipService({
    now: () => Date.parse('2026-12-07T12:00:00.000Z'),
  });
  const first = service.getDailyTip('2026-12-07T12:00:00.000Z');
  const second = service.getDailyTip('2026-12-07T18:00:00.000Z');

  assert.equal(first.dayKey, '2026-12-07');
  assert.equal(first.tip.id, second.tip.id);
  assert.equal(normalizeDateKey('2026-12-07T18:00:00.000Z'), '2026-12-07');
  assert.ok(DEFAULT_TIPS.some((tip) => tip.id === first.tip.id));
});

test('permite aportes de comunidad o facilitadores y valida contenido', () => {
  const service = createDailyTipService();
  const tip = service.createTip({
    titulo: 'Comparte una pausa',
    consejo: 'Invita a alguien del círculo a respirar contigo durante un minuto.',
    categoria: 'comunidad',
    fuente: 'facilitador',
  });

  assert.equal(tip.fuente, 'facilitador');
  assert.ok(service.listTips().some((candidate) => candidate.id === tip.id));
  assert.throws(() => service.createTip({ titulo: 'Sin consejo' }), /consejo es obligatorio/);
  assert.throws(
    () => service.createTip({ titulo: 'Consejo', consejo: 'x'.repeat(501) }),
    /500 caracteres/
  );
});

test('las utilidades web normalizan un consejo diario', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/daily-tip-utils.js')
  ).href;
  const { getTipDayKey, normalizeDailyTipInput } = await import(helperUrl);

  assert.equal(getTipDayKey('2026-12-07T12:00:00.000Z'), '2026-12-07');
  assert.deepEqual(
    normalizeDailyTipInput({
      titulo: '  Una pausa  ',
      consejo: '  Respira con calma  ',
    }),
    {
      titulo: 'Una pausa',
      consejo: 'Respira con calma',
      categoria: 'comunidad',
    }
  );
});
