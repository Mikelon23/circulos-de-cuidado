const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const {
  createPublicStoriesService,
  DEFAULT_STORIES,
} = require('../apps/api/src/public-stories.cjs');

test('crea un feed público solo con historias anonimizadas', () => {
  const service = createPublicStoriesService();
  const stories = service.listStories();

  assert.equal(stories.length, DEFAULT_STORIES.length);
  assert.ok(stories.every((story) => story.authorLabel === 'Cuidador anónimo'));
  assert.ok(stories.every((story) => !story.usuarioId));
  assert.equal(service.getStory(stories[0].id).id, stories[0].id);
});

test('filtra historias por categoría y búsqueda', () => {
  const service = createPublicStoriesService();

  assert.equal(service.listStories({ categoria: 'límites' }).length, 1);
  assert.ok(
    service.listStories({ search: 'pedir ayuda' }).some((story) =>
      story.titulo === 'Aprender a pedir ayuda'
    )
  );
  assert.deepEqual(
    service.listCategories().sort(),
    ['apoyo', 'bienestar', 'comunidad', 'límites'].sort()
  );
  assert.throws(() => service.getStory('desconocida'), /Historia no encontrada/);
});

test('las utilidades web mantienen filtros públicos consistentes', async () => {
  const helperUrl = pathToFileURL(
    path.resolve(__dirname, '../apps/web/src/public-stories-utils.js')
  ).href;
  const { filterPublicStories } = await import(helperUrl);
  const stories = DEFAULT_STORIES.map((story) => ({
    ...story,
    authorLabel: 'Cuidador anónimo',
  }));

  assert.equal(
    filterPublicStories(stories, { category: 'comunidad' }).length,
    1
  );
  assert.equal(
    filterPublicStories(stories, { search: 'descanso' }).length,
    1
  );
});
