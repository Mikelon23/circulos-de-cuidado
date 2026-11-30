export function filterResourceLibrary(resources = [], filters = {}) {
  const category = typeof filters.category === 'string' ? filters.category.trim().toLowerCase() : '';
  const type = typeof filters.type === 'string' ? filters.type.trim().toLowerCase() : '';
  const search = typeof filters.search === 'string' ? filters.search.trim().toLowerCase() : '';

  return resources
    .filter((resource) => {
      if (!category || category === 'todas') return true;
      return String(resource.categoria || '').toLowerCase() === category;
    })
    .filter((resource) => {
      if (!type || type === 'todos') return true;
      return String(resource.tipo || '').toLowerCase() === type;
    })
    .filter((resource) => {
      if (!search) return true;
      return [
        resource.titulo,
        resource.descripcion,
        resource.categoria,
        resource.tipo,
        ...(resource.etiquetas || []),
      ]
        .join(' ')
        .toLowerCase()
        .includes(search);
    });
}
