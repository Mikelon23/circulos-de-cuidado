export function normalizeEmailRecipient(email) {
  const normalized = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('El email no es válido.');
  }
  return normalized;
}

export function buildEmailPreview(type, payload = {}) {
  const templates = {
    'session-reminder': {
      subject: 'Recordatorio de sesión',
      title: 'Tu próxima sesión',
      body: payload.sessionTitle || 'Sesión de cuidado',
    },
    'weekly-summary': {
      subject: 'Tu resumen semanal',
      title: 'Círculos de Cuidado',
      body: 'Resumen de sesiones, recursos y pregunta de la semana.',
    },
    'wellbeing-alert': {
      subject: 'Alerta de bienestar',
      title: 'Una alerta necesita atención',
      body: payload.message || 'Revisa tu bienestar con apoyo.',
    },
  };
  if (!templates[type]) {
    throw new Error('El tipo de email no es válido.');
  }
  return templates[type];
}
