const crypto = require('node:crypto');

const VALID_TYPES = new Set([
  'session-reminder',
  'weekly-summary',
  'wellbeing-alert',
  'password-reset',
]);

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('El email no es válido');
  }
  return normalized;
}

function renderEmailTemplate(type, payload = {}) {
  const normalizedType = String(type || '').trim().toLowerCase();
  if (!VALID_TYPES.has(normalizedType)) {
    throw new Error('El tipo de email no es válido');
  }

  if (normalizedType === 'session-reminder') {
    const title = payload.title || 'Tu próxima sesión';
    const sessionTitle = payload.sessionTitle || 'Sesión de cuidado';
    const scheduledAt = payload.scheduledAt || 'Fecha por confirmar';
    const text = `${title}\n\n${sessionTitle}\nFecha: ${scheduledAt}\n\nEntra desde Círculos de Cuidado.`;
    const html = [
      '<main>',
      `<h1>${escapeHtml(title)}</h1>`,
      `<p><strong>${escapeHtml(sessionTitle)}</strong></p>`,
      `<p>Fecha: ${escapeHtml(scheduledAt)}</p>`,
      '<p>Entra desde Círculos de Cuidado.</p>',
      '</main>',
    ].join('');
    return { subject: 'Recordatorio de sesión', text, html };
  }

  if (normalizedType === 'weekly-summary') {
    const sessions = Array.isArray(payload.sessions) ? payload.sessions : [];
    const resources = Array.isArray(payload.resources) ? payload.resources : [];
    const question = payload.question || '¿Qué necesitas cuidar esta semana?';
    const text = [
      'Resumen semanal de Círculos de Cuidado',
      '',
      'Próximas sesiones:',
      ...(sessions.length
        ? sessions.map((session) => `- ${session.title || session.titulo}`)
        : ['- No hay sesiones próximas.']),
      '',
      'Recursos destacados:',
      ...(resources.length
        ? resources.map((resource) => `- ${resource.title || resource.titulo}`)
        : ['- Próximamente habrá nuevos recursos.']),
      '',
      `Pregunta de la semana: ${question}`,
    ].join('\n');
    const sessionHtml = sessions.length
      ? sessions.map((session) => `<li>${escapeHtml(session.title || session.titulo)}</li>`).join('')
      : '<li>No hay sesiones próximas.</li>';
    const resourceHtml = resources.length
      ? resources.map((resource) => `<li>${escapeHtml(resource.title || resource.titulo)}</li>`).join('')
      : '<li>Próximamente habrá nuevos recursos.</li>';
    const html = [
      '<main>',
      '<h1>Resumen semanal de Círculos de Cuidado</h1>',
      '<h2>Próximas sesiones</h2>',
      `<ul>${sessionHtml}</ul>`,
      '<h2>Recursos destacados</h2>',
      `<ul>${resourceHtml}</ul>`,
      '<h2>Pregunta de la semana</h2>',
      `<p>${escapeHtml(question)}</p>`,
      '</main>',
    ].join('');
    return {
      subject: 'Tu resumen semanal de Círculos de Cuidado',
      text,
      html,
    };
  }

  if (normalizedType === 'wellbeing-alert') {
    const title = 'Una alerta de bienestar necesita atención';
    const message =
      payload.message ||
      'Se han detectado señales que conviene revisar con calma y apoyo.';
    const text = `${title}\n\n${message}\n\nPuedes hablar con tu facilitador o buscar apoyo profesional.`;
    const html = [
      '<main>',
      `<h1>${escapeHtml(title)}</h1>`,
      `<p>${escapeHtml(message)}</p>`,
      '<p>Puedes hablar con tu facilitador o buscar apoyo profesional.</p>',
      '</main>',
    ].join('');
    return { subject: title, text, html };
  }

  const title = 'Recupera el acceso a tu cuenta';
  const token = payload.token || '';
  const text = `${title}\n\nUtiliza este enlace o token para restablecer tu contraseña: ${token}`;
  const html = [
    '<main>',
    `<h1>${escapeHtml(title)}</h1>`,
    `<p>Utiliza este enlace o token para restablecer tu contraseña:</p>`,
    `<p><strong>${escapeHtml(token)}</strong></p>`,
    '</main>',
  ].join('');
  return { subject: title, text, html };
}

function createEmailNotificationService({ sendEmail = null } = {}) {
  const deliveries = [];

  function sendEmailNotification({ to, type, payload = {} }) {
    const email = normalizeEmail(to);
    const template = renderEmailTemplate(type, payload);
    const delivery = {
      id: crypto.randomUUID(),
      to: email,
      type: String(type).trim().toLowerCase(),
      subject: template.subject,
      status: 'queued',
      createdAt: new Date().toISOString(),
    };
    if (typeof sendEmail === 'function') {
      sendEmail({
        to: email,
        subject: template.subject,
        text: template.text,
        html: template.html,
      });
      delivery.status = 'sent';
      delivery.sentAt = new Date().toISOString();
    }
    deliveries.push(delivery);
    return {
      ...delivery,
      template,
    };
  }

  function sendSessionReminder({ to, sessionTitle, scheduledAt, url }) {
    return sendEmailNotification({
      to,
      type: 'session-reminder',
      payload: { title: 'Recordatorio de sesión', sessionTitle, scheduledAt, url },
    });
  }

  function sendWeeklySummary({ to, sessions, resources, question }) {
    return sendEmailNotification({
      to,
      type: 'weekly-summary',
      payload: { sessions, resources, question },
    });
  }

  function sendWellbeingAlert({ to, message }) {
    return sendEmailNotification({
      to,
      type: 'wellbeing-alert',
      payload: { message },
    });
  }

  function listDeliveries() {
    return deliveries.map((delivery) => ({
      id: delivery.id,
      to: delivery.to,
      type: delivery.type,
      subject: delivery.subject,
      status: delivery.status,
      createdAt: delivery.createdAt,
      sentAt: delivery.sentAt || null,
    }));
  }

  return {
    sendEmailNotification,
    sendSessionReminder,
    sendWeeklySummary,
    sendWellbeingAlert,
    renderEmailTemplate,
    listDeliveries,
  };
}

module.exports = {
  createEmailNotificationService,
  renderEmailTemplate,
  normalizeEmail,
  escapeHtml,
  VALID_TYPES,
};
