const crypto = require('node:crypto');

const TRAINING_MODULES = [
  {
    id: 'escucha-activa',
    title: 'Escucha activa',
    description: 'Practica presencia, reflejo empático y preguntas abiertas.',
    durationMinutes: 20,
    lessons: [
      'Presta atención plena sin preparar la respuesta.',
      'Refleja emociones con palabras sencillas.',
      'Pregunta antes de ofrecer consejos.',
    ],
  },
  {
    id: 'manejo-de-crisis',
    title: 'Manejo de crisis',
    description: 'Reconoce señales urgentes y deriva con cuidado.',
    durationMinutes: 25,
    lessons: [
      'Detecta riesgo inmediato y evita minimizarlo.',
      'Mantén una comunicación clara y no acusatoria.',
      'Deriva a servicios profesionales o emergencias cuando corresponda.',
    ],
  },
  {
    id: 'limites-eticos',
    title: 'Límites éticos',
    description: 'Sostén vínculos seguros, confidenciales y profesionalmente claros.',
    durationMinutes: 20,
    lessons: [
      'No prometas confidencialidad absoluta.',
      'Define horarios, canales y alcance de acompañamiento.',
      'Evita relaciones duales o dependencia emocional.',
    ],
  },
  {
    id: 'uso-de-la-plataforma',
    title: 'Uso de la plataforma',
    description: 'Aprende a preparar sesiones y usar las herramientas disponibles.',
    durationMinutes: 15,
    lessons: [
      'Revisa círculos, miembros y próximas sesiones.',
      'Prepara guiones y registra notas con consentimiento.',
      'Consulta alertas y deriva casos sensibles.',
    ],
  },
];

function createFacilitatorTrainingService({ facilitatorService } = {}) {
  if (!facilitatorService || typeof facilitatorService.listFacilitators !== 'function') {
    throw new Error('Se requiere un servicio de facilitadores válido');
  }

  const progress = new Map();

  function assertFacilitator(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El usuario es obligatorio');
    }
    const facilitator = facilitatorService
      .listFacilitators()
      .find((candidate) => candidate.usuarioId === normalizedUserId);
    if (!facilitator) {
      throw new Error('Perfil de facilitador no encontrado');
    }
    return facilitator;
  }

  function getModules(userId) {
    assertFacilitator(userId);
    const normalizedUserId = String(userId).trim();
    const completedIds = new Set(
      (progress.get(normalizedUserId) || []).map((item) => item.moduleId)
    );
    return TRAINING_MODULES.map((module) => ({
      ...module,
      lessons: [...module.lessons],
      completed: completedIds.has(module.id),
    }));
  }

  function completeModule(userId, moduleId) {
    assertFacilitator(userId);
    const normalizedUserId = String(userId).trim();
    const normalizedModuleId = String(moduleId || '').trim();
    if (!TRAINING_MODULES.some((module) => module.id === normalizedModuleId)) {
      throw new Error('Módulo de formación no encontrado');
    }
    const completed = progress.get(normalizedUserId) || [];
    if (!completed.some((item) => item.moduleId === normalizedModuleId)) {
      completed.push({
        id: crypto.randomUUID(),
        moduleId: normalizedModuleId,
        completedAt: new Date().toISOString(),
      });
      progress.set(normalizedUserId, completed);
    }
    return getProgress(userId);
  }

  function getProgress(userId) {
    assertFacilitator(userId);
    const normalizedUserId = String(userId).trim();
    const completed = (progress.get(normalizedUserId) || [])
      .slice()
      .sort((a, b) => new Date(a.completedAt) - new Date(b.completedAt));
    const total = TRAINING_MODULES.length;
    const completedCount = completed.length;
    return {
      completedCount,
      total,
      percentage: Math.round((completedCount / total) * 100),
      completed,
    };
  }

  return {
    getModules,
    completeModule,
    getProgress,
  };
}

module.exports = {
  createFacilitatorTrainingService,
  TRAINING_MODULES,
};
