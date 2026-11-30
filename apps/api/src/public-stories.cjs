const crypto = require('node:crypto');

const DEFAULT_STORIES = [
  {
    id: 'historia-comenzar-pedir-ayuda',
    titulo: 'Aprender a pedir ayuda',
    resumen: 'Cuando cuidar dejó de ser una responsabilidad individual.',
    contenido:
      'Durante mucho tiempo pensé que pedir apoyo era reconocer un fracaso. Con el tiempo entendí que compartir el peso me permitió cuidar con más paciencia y descansar sin culpa.',
    categoria: 'apoyo',
    etiquetas: ['pedir ayuda', 'descanso', 'comunidad'],
  },
  {
    id: 'historia-cuidar-con-limites',
    titulo: 'Cuidar también necesita límites',
    resumen: 'Pequeñas decisiones que protegieron la relación familiar.',
    contenido:
      'Establecer horarios claros y dejar espacios personales no me hizo menos cuidadora. Fue una forma de conservar energía para estar presente cuando realmente podía.',
    categoria: 'límites',
    etiquetas: ['límites', 'energía', 'familia'],
  },
  {
    id: 'historia-cambio-de-perspectiva',
    titulo: 'Encontrar algo nuevo en los días difíciles',
    resumen: 'Una práctica pequeña que devolvió significado a la rutina.',
    contenido:
      'Empecé a escribir una frase breve al final del día sobre algo que hubiera quedado conmigo. No cambió la situación, pero hizo visibles momentos de conexión que antes pasaban desapercibidos.',
    categoria: 'bienestar',
    etiquetas: ['gratitud', 'rutina', 'bienestar'],
  },
  {
    id: 'historia-no-estar-sola',
    titulo: 'Descubrir que no estaba sola',
    resumen: 'El valor de escuchar historias cercanas sin juzgar.',
    contenido:
      'Escuchar a otras personas describir dudas parecidas a las mías me ayudó a dejar de compararme y a pedir ayuda antes de llegar al agotamiento.',
    categoria: 'comunidad',
    etiquetas: ['círculo', 'escucha', 'apoyo mutuo'],
  },
];

function normalizeText(value) {
  return String(value || '').trim();
}

function createPublicStoriesService() {
  const stories = DEFAULT_STORIES.map((story) => ({
    ...story,
    authorLabel: 'Cuidador anónimo',
    etiquetas: [...story.etiquetas],
    createdAt: '2026-01-01T12:00:00.000Z',
  }));

  function sanitizeStory(story) {
    return {
      id: story.id,
      titulo: story.titulo,
      resumen: story.resumen,
      contenido: story.contenido,
      categoria: story.categoria,
      etiquetas: [...story.etiquetas],
      authorLabel: 'Cuidador anónimo',
      createdAt: story.createdAt,
    };
  }

  function listStories(options = {}) {
    const category = normalizeText(options.category ?? options.categoria).toLowerCase();
    const search = normalizeText(options.search ?? options.q).toLowerCase();
    return stories
      .filter((story) => !category || category === 'todas' || story.categoria.toLowerCase() === category)
      .filter((story) => {
        if (!search) return true;
        const haystack = [
          story.titulo,
          story.resumen,
          story.contenido,
          story.categoria,
          ...story.etiquetas,
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(search);
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(sanitizeStory);
  }

  function getStory(storyId) {
    const normalizedId = normalizeText(storyId);
    if (!normalizedId) {
      throw new Error('El identificador de la historia es obligatorio');
    }
    const story = stories.find((candidate) => candidate.id === normalizedId);
    if (!story) {
      throw new Error('Historia no encontrada');
    }
    return sanitizeStory(story);
  }

  function listCategories() {
    return [...new Set(stories.map((story) => story.categoria))].sort((a, b) =>
      a.localeCompare(b, 'es')
    );
  }

  return {
    listStories,
    getStory,
    listCategories,
  };
}

module.exports = {
  createPublicStoriesService,
  DEFAULT_STORIES,
};
