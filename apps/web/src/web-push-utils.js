export function isWebPushSupported() {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function buildNotificationPayload(type, payload = {}) {
  const templates = {
    session: {
      title: 'Sesión próxima',
      body: payload.sessionTitle ? `Recuerda: ${payload.sessionTitle}` : 'Tienes una sesión próxima.',
      url: payload.url || '/agenda',
      category: 'session',
    },
    'check-in': {
      title: 'Momento de check-in',
      body: '¿Cómo te sientes hoy?',
      url: '/',
      category: 'check-in',
    },
    message: {
      title: 'Nuevo apoyo en tu círculo',
      body: 'Hay una actualización nueva esperándote.',
      url: '/',
      category: 'message',
    },
  };
  if (!templates[type]) {
    throw new Error('El tipo de recordatorio no es válido.');
  }
  return templates[type];
}
