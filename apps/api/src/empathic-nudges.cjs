const crypto = require('node:crypto');

function daysBetween(reference, value) {
  const current = new Date(reference);
  const previous = new Date(value);
  if (Number.isNaN(current.getTime()) || Number.isNaN(previous.getTime())) {
    return null;
  }
  return Math.max(0, Math.floor((current - previous) / 86400000));
}

function createEmpathicNudgesService({
  checkInService,
  preferencesService,
  doNotDisturbService,
  now = () => Date.now(),
} = {}) {
  if (!checkInService || typeof checkInService.listCheckInsByUser !== 'function') {
    throw new Error('Se requiere un servicio de check-ins válido');
  }

  const dismissed = new Map();
  const sent = new Map();

  function getNudge(userId, options = {}) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const reference = options.now ? new Date(options.now) : new Date(now());
    if (Number.isNaN(reference.getTime())) {
      throw new Error('La fecha de referencia no es válida');
    }

    const history = checkInService.listCheckInsByUser(normalizedUserId, {
      period: 'all',
      now: reference.toISOString(),
    });
    const latest = history[0];
    let elapsedDays = 0;
    if (latest) {
      elapsedDays =
        daysBetween(reference, latest.respondidoEn || latest.createdAt) ?? elapsedDays;
    } else {
      elapsedDays = 3;
    }

    if (doNotDisturbService?.isMuted?.(normalizedUserId, reference)) {
      return null;
    }
    if (
      preferencesService &&
      !preferencesService.shouldNotify(normalizedUserId, 'push', 'checkins')
    ) {
      return null;
    }

    if (elapsedDays < 3) return null;
    if (dismissed.get(normalizedUserId) === reference.toISOString().slice(0, 10)) {
      return null;
    }

    const title = '¿Todo bien?';
    const message =
      elapsedDays === 3
        ? 'Hace 3 días que no haces check-in. ¿Todo bien?'
        : `Hace ${elapsedDays} días que no haces check-in. ¿Todo bien?`;

    const key = `${normalizedUserId}:${reference.toISOString().slice(0, 10)}`;
    let nudge = sent.get(key);
    if (!nudge) {
      nudge = {
        id: crypto.randomUUID(),
        userId: normalizedUserId,
        title,
        message,
        elapsedDays,
        date: reference.toISOString().slice(0, 10),
        dismissed: false,
      };
      sent.set(key, nudge);
    }
    return { ...nudge };
  }

  function dismissNudge(userId, nudgeId, reference = new Date(now())) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    if (!nudgeId) {
      throw new Error('El identificador del nudge es obligatorio');
    }
    const date = new Date(reference);
    if (Number.isNaN(date.getTime())) {
      throw new Error('La fecha de referencia no es válida');
    }
    dismissed.set(normalizedUserId, date.toISOString().slice(0, 10));
    return {
      id: nudgeId,
      dismissed: true,
      date: date.toISOString().slice(0, 10),
    };
  }

  return {
    getNudge,
    dismissNudge,
  };
}

module.exports = {
  createEmpathicNudgesService,
  daysBetween,
};
