const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const {
  createResourceLibraryService,
  DEFAULT_RESOURCES,
} = require('../apps/api/src/resource-library.cjs');

test('la biblioteca ofrece recursos curados por categoría y tipo', () => {
  const service = createResourceLibraryService();
  const resources = service.listResources();

  assert.equal(resources.length, DEFAULT_RESOURCES.length);
  assert.equal(service.listResources({ categoria: 'Autocuidado', tipo: 'video' }).length, 1);
  assert.equal(service.listResources({ search: 'culpa' }).length, 1);
  assert.equal(service.getResource(resources[0].id).id, resources[0].id);
  assert.ok(service.listCategories().includes('Bienestar emocional'));
});

test('permite CRUD básico y validación de tipo', () => {
  const service = createResourceLibraryService();
  const created = service.createResource({
    titulo: 'Organizar la ayuda familiar',
    descripcion: 'Cómo repartir tareas sin sobrecargar a una sola persona.',
    categoria: 'Cuidados prácticos',
    tipo: 'guia',
    tags: ['familia', 'organización'],
  });

  assert.equal(created.activo, true);
  assert.equal(created.etiquetas.length, 2);

  const updated = service.updateResource(created.id, {
    titulo: 'Repartir las tareas familiares',
    activo: false,
  });
  assert.equal(updated.titulo, 'Repartir las tareas familiares');
  assert.equal(updated.activo, false);
  assert.equal(service.listResources({ includeInactive: false }).some((item) => item.id === created.id), false);
  assert.equal(service.deleteResource(created.id).id, created.id);

  assert.throws(
    () => service.createResource({
      titulo: 'Recurso',
      descripcion: 'Descripción',
      categoria: 'General',
      tipo: 'audio',
    }),
    /tipo de recurso/
  );
});

test('las utilidades web filtran artículos, videos y guías', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/resource-library-utils.js')
  ).href;
  const { filterResourceLibrary } = await import(helperUrl);

  assert.equal(
    filterResourceLibrary(DEFAULT_RESOURCES, { category: 'Autocuidado', type: 'video' }).length,
    1
  );
  assert.equal(
    filterResourceLibrary(DEFAULT_RESOURCES, { search: 'comunicación' }).length,
    1
  );
});
