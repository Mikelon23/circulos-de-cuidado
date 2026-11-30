const crypto = require('node:crypto');

const VALID_TYPES = new Set(['articulo', 'video', 'podcast', 'guia']);

const DEFAULT_RESOURCES = [
  {
    id: 'recurso-manejo-de-culpa',
    titulo: 'Cuando aparece la culpa',
    descripcion: 'Claves para reconocer la culpa sin convertirla en castigo.',
    categoria: 'Bienestar emocional',
    tipo: 'articulo',
    url: null,
    duracion: '5 min',
    etiquetas: ['culpa', 'bienestar', 'autoaceptación'],
  },
  {
    id: 'recurso-comunicacion-medicos',
    titulo: 'Preparar una conversación con profesionales',
    descripcion: 'Preguntas útiles para llegar a una consulta con más claridad.',
    categoria: 'Cuidados prácticos',
    tipo: 'guia',
    url: null,
    duracion: '8 min',
    etiquetas: ['médicos', 'comunicación', 'preguntas'],
  },
  {
    id: 'recurso-pausar-respirar',
    titulo: 'Una pausa breve para volver al cuerpo',
    descripcion: 'Una práctica guiada sencilla para recuperar estabilidad.',
    categoria: 'Autocuidado',
    tipo: 'video',
    url: '/respiro',
    duracion: '15 min',
    etiquetas: ['respiración', 'pausa', 'autocuidado'],
  },
  {
    id: 'recurso-agotamiento-cuidar',
    titulo: 'Escuchar las señales de agotamiento',
    descripcion: 'Cómo reconocer límites y buscar apoyo antes de llegar al límite.',
    categoria: 'Prevención',
    tipo: 'podcast',
    url: null,
    duracion: '12 min',
    etiquetas: ['agotamiento', 'límites', 'apoyo'],
  },
];

function normalizeTags(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value
      .split(/[,;\n]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function sanitizeResource(resource) {
  return {
    ...resource,
    etiquetas: [...resource.etiquetas],
  };
}

function createResourceLibraryService() {
  const resources = DEFAULT_RESOURCES.map((resource) => ({
    ...resource,
    etiquetas: [...resource.etiquetas],
    activo: true,
    createdAt: '2026-01-01T12:00:00.000Z',
    updatedAt: '2026-01-01T12:00:00.000Z',
  }));

  function normalizeType(value) {
    const normalized = String(value || '').trim().toLowerCase();
    return VALID_TYPES.has(normalized) ? normalized : null;
  }

  function listResources(options = {}) {
    const category = String(options.category ?? options.categoria ?? '').trim().toLowerCase();
    const type = String(options.type ?? options.tipo ?? '').trim().toLowerCase();
    const search = String(options.search ?? options.q ?? '').trim().toLowerCase();
    const includeInactive = Boolean(options.includeInactive);

    return resources
      .filter((resource) => includeInactive || resource.activo)
      .filter((resource) => !category || category === 'todas' || resource.categoria.toLowerCase() === category)
      .filter((resource) => !type || type === 'todos' || resource.tipo === type)
      .filter((resource) => {
        if (!search) return true;
        return [
          resource.titulo,
          resource.descripcion,
          resource.categoria,
          resource.tipo,
          ...resource.etiquetas,
        ]
          .join(' ')
          .toLowerCase()
          .includes(search);
      })
      .map(sanitizeResource);
  }

  function getResource(resourceId) {
    const normalizedId = String(resourceId || '').trim();
    if (!normalizedId) {
      throw new Error('El identificador del recurso es obligatorio');
    }
    const resource = resources.find((candidate) => candidate.id === normalizedId);
    if (!resource) {
      throw new Error('Recurso no encontrado');
    }
    return sanitizeResource(resource);
  }

  function listCategories() {
    return [...new Set(resources.filter((resource) => resource.activo).map((resource) => resource.categoria))]
      .sort((a, b) => a.localeCompare(b, 'es'));
  }

  function createResource(payload = {}) {
    const titulo = String(payload.titulo ?? '').trim();
    const descripcion = String(payload.descripcion ?? '').trim();
    const categoria = String(payload.categoria ?? '').trim();
    const tipo = normalizeType(payload.tipo ?? payload.type);
    if (!titulo) throw new Error('El título del recurso es obligatorio');
    if (!descripcion) throw new Error('La descripción del recurso es obligatoria');
    if (!categoria) throw new Error('La categoría del recurso es obligatoria');
    if (!tipo) throw new Error('El tipo de recurso no es válido');

    const now = new Date().toISOString();
    const resource = {
      id: payload.id ? String(payload.id).trim() : crypto.randomUUID(),
      titulo,
      descripcion,
      categoria,
      tipo,
      url: payload.url ? String(payload.url).trim() : null,
      duracion: payload.duracion ? String(payload.duracion).trim() : null,
      etiquetas: normalizeTags(payload.etiquetas ?? payload.tags),
      activo: payload.activo === undefined ? true : Boolean(payload.activo),
      createdAt: now,
      updatedAt: now,
    };
    resources.push(resource);
    return sanitizeResource(resource);
  }

  function updateResource(resourceId, updates = {}) {
    const resource = resources.find((candidate) => candidate.id === resourceId);
    if (!resource) throw new Error('Recurso no encontrado');

    if (updates.titulo !== undefined) {
      resource.titulo = String(updates.titulo).trim();
      if (!resource.titulo) throw new Error('El título del recurso es obligatorio');
    }
    if (updates.descripcion !== undefined) {
      resource.descripcion = String(updates.descripcion).trim();
      if (!resource.descripcion) throw new Error('La descripción del recurso es obligatoria');
    }
    if (updates.categoria !== undefined) {
      resource.categoria = String(updates.categoria).trim();
      if (!resource.categoria) throw new Error('La categoría del recurso es obligatoria');
    }
    if (updates.tipo !== undefined || updates.type !== undefined) {
      const tipo = normalizeType(updates.tipo ?? updates.type);
      if (!tipo) throw new Error('El tipo de recurso no es válido');
      resource.tipo = tipo;
    }
    if (updates.url !== undefined) {
      resource.url = updates.url ? String(updates.url).trim() : null;
    }
    if (updates.duracion !== undefined) {
      resource.duracion = updates.duracion ? String(updates.duracion).trim() : null;
    }
    if (updates.etiquetas !== undefined || updates.tags !== undefined) {
      resource.etiquetas = normalizeTags(updates.etiquetas ?? updates.tags);
    }
    if (updates.activo !== undefined) {
      resource.activo = Boolean(updates.activo);
    }
    resource.updatedAt = new Date().toISOString();
    return sanitizeResource(resource);
  }

  function deleteResource(resourceId) {
    const index = resources.findIndex((candidate) => candidate.id === resourceId);
    if (index === -1) throw new Error('Recurso no encontrado');
    const [deleted] = resources.splice(index, 1);
    return sanitizeResource(deleted);
  }

  return {
    listResources,
    getResource,
    listCategories,
    createResource,
    updateResource,
    deleteResource,
  };
}

module.exports = {
  createResourceLibraryService,
  DEFAULT_RESOURCES,
};
