export function filterPublicStories(stories = [], filters = {}) {
  const category = typeof filters.category === 'string' ? filters.category.trim().toLowerCase() : '';
  const search = typeof filters.search === 'string' ? filters.search.trim().toLowerCase() : '';
  return stories
    .filter((story) => {
      if (!category || category === 'todas') return true;
      return String(story.categoria || '').toLowerCase() === category;
    })
    .filter((story) => {
      if (!search) return true;
      const haystack = [
        story.titulo,
        story.resumen,
        story.contenido,
        story.categoria,
        ...(story.etiquetas || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(search);
    });
}
