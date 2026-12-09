const crypto = require('node:crypto');

const VALID_CATEGORIES = new Set([
  'session',
  'check-in',
  'message',
  'wellbeing',
  'newsletter',
]);

function normalizeSubscription(subscription = {}) {
  const endpoint = String(subscription.endpoint || '').trim();
  const expirationTime = subscription.expirationTime ?? null;
  const keys = subscription.keys && typeof subscription.keys === 'object'
    ? {
        p256dh: String(subscription.keys.p256dh || '').trim(),
        auth: String(subscription.keys.auth || '').trim(),
      }
    : null;
  if (!endpoint) {
    throw new Error('El endpoint de la suscripción es obligatorio');
  }
  if (!keys?.p256dh || !keys?.auth) {
    throw new Error('Las claves de la suscripción son obligatorias');
  }
  return {
    endpoint,
    expirationTime,
    keys,
  };
}

function createWebPushService() {
  const subscriptions = new Map();
  const notifications = [];

  function subscribe(userId, subscription) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const normalized = normalizeSubscription(subscription);
    const record = {
      id: crypto.randomUUID(),
      userId: normalizedUserId,
      ...normalized,
      enabled: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    subscriptions.set(normalizedUserId, record);
    return sanitizeSubscription(record);
  }

  function unsubscribe(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const record = subscriptions.get(normalizedUserId);
    if (record) {
      record.enabled = false;
      record.updatedAt = new Date().toISOString();
    }
    return record ? sanitizeSubscription(record) : null;
  }

  function getSubscription(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const record = subscriptions.get(normalizedUserId);
    return record ? sanitizeSubscription(record) : null;
  }

  function sanitizeSubscription(record) {
    return {
      id: record.id,
      userId: record.userId,
      endpoint: record.endpoint,
      expirationTime: record.expirationTime,
      enabled: record.enabled,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  function notify(userId, payload = {}) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const title = String(payload.title || '').trim();
    const body = String(payload.body || '').trim();
    const category = String(payload.category || 'session').trim().toLowerCase();
    const url = String(payload.url || '/').trim();
    if (!title) {
      throw new Error('El título de la notificación es obligatorio');
    }
    if (!body) {
      throw new Error('El cuerpo de la notificación es obligatorio');
    }
    if (!VALID_CATEGORIES.has(category)) {
      throw new Error('La categoría de notificación no es válida');
    }
    const record = subscriptions.get(normalizedUserId);
    const notification = {
      id: crypto.randomUUID(),
      userId: normalizedUserId,
      title,
      body,
      category,
      url,
      delivered: Boolean(record?.enabled),
      createdAt: new Date().toISOString(),
    };
    notifications.push(notification);
    return { ...notification };
  }

  function listNotifications(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    return notifications
      .filter((notification) => notification.userId === normalizedUserId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((notification) => ({ ...notification }));
  }

  function buildReminder(type, payload = {}) {
    const templates = {
      session: {
        title: 'Sesión próxima',
        body: payload.sessionTitle
          ? `Recuerda: ${payload.sessionTitle}`
          : 'Tienes una sesión próxima.',
        url: payload.url || '/agenda',
      },
      'check-in': {
        title: 'Momento de check-in',
        body: '¿Cómo te sientes hoy?',
        url: '/',
      },
      message: {
        title: 'Nuevo apoyo en tu círculo',
        body: 'Hay una actualización nueva esperándote.',
        url: '/',
      },
    };
    const selected = templates[type];
    if (!selected) {
      throw new Error('El tipo de recordatorio no es válido');
    }
    return {
      ...selected,
      category: type,
    };
  }

  return {
    subscribe,
    unsubscribe,
    getSubscription,
    notify,
    listNotifications,
    buildReminder,
  };
}

module.exports = {
  createWebPushService,
  normalizeSubscription,
  VALID_CATEGORIES,
};
