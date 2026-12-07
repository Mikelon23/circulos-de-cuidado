const crypto = require('node:crypto');

const DEFAULT_TIPS = [
  {
    id: 'consejo-pausa-1',
    titulo: 'Haz una pausa breve',
    consejo: 'Antes de responder a una exigencia, respira despacio tres veces y pregunta qué es urgente.',
    categoria: 'autocuidado',
  },
  {
    id: 'consejo-limites-2',
    titulo: 'Protege un límite pequeño',
    consejo: 'Elige una tarea que puedes posponer hoy y comunica el límite con una frase clara.',
    categoria: 'límites',
  },
  {
    id: 'consejo-apoyo-3',
    titulo: 'Pide una ayuda concreta',
    consejo: 'Cambiar una solicitud general por una petición específica facilita que alguien pueda acompañarte.',
    categoria: 'apoyo',
  },
  {
    id: 'consejo-descanso-4',
    titulo: 'Diseña un descanso real',
    consejo: 'Reserva cinco minutos sin pantallas ni responsabilidades y dedica ese tiempo a tu cuerpo.',
    categoria: 'descanso',
  },
  {
    id: 'consejo-conexion-5',
    titulo: 'Reconoce una conexión',
    consejo: 'Busca una persona con quien puedas compartir una dificultad pequeña sin tener que resolverla.',
    categoria: 'comunidad',
  },
];

function normalizeDateKey(reference = new Date()) {
  const date = new Date(reference);
  if (Number.isNaN(date.getTime())) {
    throw new Error('La fecha de referencia no es válida');
  }
  return date.toISOString().slice(0, 10);
}

function createDailyTipService({ now = () => Date.now() } = {}) {
  const tips = DEFAULT_TIPS.map((tip) => ({
    ...tip,
    activo: true,
    fuente: 'comunidad',
    createdAt: '2026-01-01T12:00:00.000Z',
  }));

  function sanitizeTip(tip) {
    return { ...tip };
  }

  function getDailyTip(reference = new Date(now())) {
    const dayKey = normalizeDateKey(reference);
    const activeTips = tips.filter((tip) => tip.activo);
    if (!activeTips.length) {
      throw new Error('No hay consejos disponibles');
    }
    const seed = [...dayKey].reduce((total, character) => total + character.charCodeAt(0), 0);
    return {
      dayKey,
      tip: sanitizeTip(activeTips[seed % activeTips.length]),
    };
  }

  function createTip(payload = {}) {
    const titulo = String(payload.titulo || '').trim();
    const consejo = String(payload.consejo || payload.tip || '').trim();
    const categoria = String(payload.categoria || 'comunidad').trim();
    const fuente = String(payload.fuente || 'facilitador').trim();
    if (!titulo) {
      throw new Error('El título del consejo es obligatorio');
    }
    if (!consejo) {
      throw new Error('El consejo es obligatorio');
    }
    if (consejo.length > 500) {
      throw new Error('El consejo debe tener 500 caracteres o menos');
    }
    const nowIso = new Date(now()).toISOString();
    const tip = {
      id: payload.id ? String(payload.id).trim() : crypto.randomUUID(),
      titulo,
      consejo,
      categoria: categoria || 'comunidad',
      fuente,
      activo: payload.activo === undefined ? true : Boolean(payload.activo),
      createdAt: nowIso,
    };
    tips.push(tip);
    return sanitizeTip(tip);
  }

  function listTips(options = {}) {
    const includeInactive = Boolean(options.includeInactive);
    return tips
      .filter((tip) => includeInactive || tip.activo)
      .map(sanitizeTip);
  }

  return {
    getDailyTip,
    createTip,
    listTips,
  };
}

module.exports = {
  createDailyTipService,
  DEFAULT_TIPS,
  normalizeDateKey,
};
