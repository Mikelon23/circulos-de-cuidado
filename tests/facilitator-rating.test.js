const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createFacilitatorService } = require('../apps/api/src/facilitators.cjs');
const { createFacilitatorRatingService } = require('../apps/api/src/facilitator-ratings.cjs');

test('califica facilitadores de forma anónima y calcula promedio', () => {
  const facilitatorService = createFacilitatorService();
  const facilitator = facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    activo: true,
  });
  const ratingService = createFacilitatorRatingService({ facilitatorService });

  const first = ratingService.createRating({
    facilitatorId: facilitator.id,
    sessionId: 'session-1',
    reviewerId: 'caregiver-1',
    score: 5,
    comment: 'Muy buena escucha.',
  });
  const second = ratingService.createRating({
    facilitatorId: facilitator.id,
    sessionId: 'session-1',
    reviewerId: 'caregiver-2',
    score: 3,
  });

  assert.ok(!first.reviewerId);
  assert.ok(!second.reviewerId);
  assert.equal(ratingService.listRatings(facilitator.id).length, 2);
  const summary = ratingService.getSummary(facilitator.id);
  assert.equal(summary.average, 4);
  assert.equal(summary.reviewCount, 2);
  assert.equal(summary.distribution[4].count, 1);
});

test('rechaza puntuaciones, facilitadores y duplicados inválidos', () => {
  const facilitatorService = createFacilitatorService();
  const facilitator = facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    activo: true,
  });
  const ratingService = createFacilitatorRatingService({ facilitatorService });

  assert.throws(
    () =>
      ratingService.createRating({
        facilitatorId: facilitator.id,
        sessionId: 'session-1',
        reviewerId: 'caregiver-1',
        score: 6,
      }),
    /puntuación/
  );
  const created = ratingService.createRating({
    facilitatorId: facilitator.id,
    sessionId: 'session-1',
    reviewerId: 'caregiver-1',
    score: 4,
  });
  assert.ok(created.id);
  assert.throws(
    () =>
      ratingService.createRating({
        facilitatorId: facilitator.id,
        sessionId: 'session-1',
        reviewerId: 'caregiver-1',
        score: 5,
      }),
    /Ya calificaste/
  );
});

test('las utilidades web normalizan puntuaciones y promedio', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/facilitator-rating-utils.js')
  ).href;
  const {
    normalizeFacilitatorRatingInput,
    calculateRatingAverage,
  } = await import(helperUrl);

  assert.deepEqual(
    normalizeFacilitatorRatingInput({
      facilitatorId: ' facilitator-1 ',
      sessionId: ' session-1 ',
      score: 5,
      comment: '  Excelente acompañamiento  ',
    }),
    {
      facilitatorId: 'facilitator-1',
      sessionId: 'session-1',
      score: 5,
      comment: 'Excelente acompañamiento',
    }
  );
  assert.equal(
    calculateRatingAverage([{ score: 5 }, { score: 3 }, { score: 4 }]),
    4
  );
});
