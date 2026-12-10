const VALID_FREQUENCIES = new Set(['inmediata', 'diaria', 'semanal', 'nunca']);
const VALID_CATEGORIES = [
  'sessions',
  'checkins',
  'messages',
  'wellbeing',
  'newsletter',
];

function createNotificationPreferencesService() {
  const preferences = new Map();

  function getDefaults() {
    return {
      push: {
        sessions: true,
        checkins: true,
        messages: true,
        wellbeing: true,
        newsletter: false,
      },
      email: {
        sessions: true,
        checkins: false,
        messages: false,
        wellbeing: true,
        newsletter: true,
      },
      frequency: 'diaria',
    };
  }

  function sanitizePreferences(value) {
    return {
      push: Object.fromEntries(
        VALID_CATEGORIES.map((category) => [
          category,
          value.push?.[category] !== false,
        ])
      ),
      email: Object.fromEntries(
        VALID_CATEGORIES.map((category) => [
          category,
          value.email?.[category] !== false,
        ])
      ),
      frequency: VALID_FREQUENCIES.has(value.frequency)
        ? value.frequency
        : 'diaria',
    };
  }

  function getPreferences(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    return sanitizePreferences(preferences.get(normalizedUserId) || getDefaults());
  }

  function updatePreferences(userId, updates = {}) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    if (updates.frequency !== undefined && !VALID_FREQUENCIES.has(updates.frequency)) {
      throw new Error('La frecuencia no es válida');
    }
    const current = getPreferences(normalizedUserId);
    const next = {
      push: { ...current.push },
      email: { ...current.email },
      frequency: updates.frequency ?? current.frequency,
    };

    for (const category of VALID_CATEGORIES) {
      if (updates.push?.[category] !== undefined) {
        if (typeof updates.push[category] !== 'boolean') {
          throw new Error(`La preferencia push de ${category} debe ser booleana`);
        }
        next.push[category] = updates.push[category];
      }
      if (updates.email?.[category] !== undefined) {
        if (typeof updates.email[category] !== 'boolean') {
          throw new Error(`La preferencia email de ${category} debe ser booleana`);
        }
        next.email[category] = updates.email[category];
      }
    }

    preferences.set(normalizedUserId, sanitizePreferences(next));
    return getPreferences(normalizedUserId);
  }

  function shouldNotify(userId, channel, category) {
    const normalizedChannel = String(channel || '').toLowerCase();
    const normalizedCategory = String(category || '').toLowerCase();
    if (!['push', 'email'].includes(normalizedChannel)) {
      throw new Error('El canal de notificación no es válido');
    }
    if (!VALID_CATEGORIES.includes(normalizedCategory)) {
      throw new Error('La categoría de notificación no es válida');
    }
    const value = getPreferences(userId);
    return value[normalizedChannel][normalizedCategory] && value.frequency !== 'nunca';
  }

  return {
    getPreferences,
    updatePreferences,
    shouldNotify,
  };
}

module.exports = {
  createNotificationPreferencesService,
  VALID_FREQUENCIES,
  VALID_CATEGORIES,
};
