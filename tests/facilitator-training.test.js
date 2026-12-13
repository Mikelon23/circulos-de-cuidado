const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { createFacilitatorService } = require('../apps/api/src/facilitators.cjs');
const {
  createFacilitatorTrainingService,
  TRAINING_MODULES,
} = require('../apps/api/src/facilitator-training.cjs');

test('ofrece los cuatro módulos y registra progreso por facilitador', () => {
  const facilitatorService = createFacilitatorService();
  facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    activo: true,
  });
  const training = createFacilitatorTrainingService({ facilitatorService });

  assert.equal(training.getModules('facilitator-1').length, 4);
  assert.equal(TRAINING_MODULES.length, 4);
  const firstProgress = training.completeModule('facilitator-1', 'escucha-activa');
  assert.equal(firstProgress.completedCount, 1);
  assert.equal(firstProgress.percentage, 25);

  const repeated = training.completeModule('facilitator-1', 'escucha-activa');
  assert.equal(repeated.completedCount, 1);
  const modules = training.getModules('facilitator-1');
  assert.equal(modules.find((module) => module.id === 'escucha-activa').completed, true);
});

test('rechaza usuarios sin perfil y módulos desconocidos', () => {
  const facilitatorService = createFacilitatorService();
  const training = createFacilitatorTrainingService({ facilitatorService });

  assert.throws(
    () => training.getModules('facilitator-unknown'),
    /[Pp]erfil de facilitador/
  );

  facilitatorService.createFacilitator({
    usuarioId: 'facilitator-1',
    activo: true,
  });
  assert.throws(
    () => training.completeModule('facilitator-1', 'desconocido'),
    /Módulo/
  );
});

test('la utilidad web calcula progreso básico', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/facilitator-training-utils.js')
  ).href;
  const { calculateTrainingProgress } = await import(helperUrl);

  assert.deepEqual(
    calculateTrainingProgress([
      { completed: true },
      { completed: false },
      { completed: true },
      { completed: false },
    ]),
    { completedCount: 2, total: 4, percentage: 50 }
  );
});
