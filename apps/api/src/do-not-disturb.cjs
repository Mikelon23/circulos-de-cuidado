function normalizeTime(value, fieldName) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value.trim())) {
    throw new Error(`${fieldName} debe tener formato HH:mm`);
  }
  return value.trim();
}

function timeToMinutes(value) {
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function createDoNotDisturbService({ now = () => Date.now() } = {}) {
  const settings = new Map();

  function getDefaults() {
    return {
      enabled: false,
      startTime: '22:00',
      endTime: '07:00',
    };
  }

  function getSettings(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    return { ... (settings.get(normalizedUserId) || getDefaults()) };
  }

  function updateSettings(userId, updates = {}) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const current = getSettings(normalizedUserId);
    const next = {
      enabled:
        updates.enabled === undefined
          ? current.enabled
          : Boolean(updates.enabled),
      startTime:
        updates.startTime === undefined
          ? current.startTime
          : normalizeTime(updates.startTime, 'La hora de inicio'),
      endTime:
        updates.endTime === undefined
          ? current.endTime
          : normalizeTime(updates.endTime, 'La hora de fin'),
    };
    settings.set(normalizedUserId, next);
    return { ...next };
  }

  function isMuted(userId, reference = new Date(now())) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const date = new Date(reference);
    if (Number.isNaN(date.getTime())) {
      throw new Error('La fecha de referencia no es válida');
    }
    const value = getSettings(normalizedUserId);
    if (!value.enabled) return false;

    const minutes = date.getHours() * 60 + date.getMinutes();
    const start = timeToMinutes(value.startTime);
    const end = timeToMinutes(value.endTime);
    if (start === end) return true;
    if (start < end) {
      return minutes >= start && minutes < end;
    }
    return minutes >= start || minutes < end;
  }

  return {
    getSettings,
    updateSettings,
    isMuted,
  };
}

module.exports = {
  createDoNotDisturbService,
  normalizeTime,
  timeToMinutes,
};
