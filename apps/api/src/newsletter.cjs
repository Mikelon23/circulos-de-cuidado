function getDateRange(reference = new Date()) {
  const date = new Date(reference);
  if (Number.isNaN(date.getTime())) {
    throw new Error('La fecha de referencia no es válida');
  }
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createNewsletterService({
  userService,
  sessionService,
  resourceLibraryService,
  weeklyQuestionService,
  now = () => Date.now(),
} = {}) {
  if (!userService || typeof userService.getUserById !== 'function') {
    throw new Error('Se requiere un servicio de usuarios válido');
  }
  if (!sessionService || typeof sessionService.listSessions !== 'function') {
    throw new Error('Se requiere un servicio de sesiones válido');
  }
  if (!resourceLibraryService || typeof resourceLibraryService.listResources !== 'function') {
    throw new Error('Se requiere una biblioteca de recursos válida');
  }
  if (!weeklyQuestionService || typeof weeklyQuestionService.getCurrentQuestion !== 'function') {
    throw new Error('Se requiere un servicio de pregunta semanal válido');
  }

  const subscriptions = new Map();
  const deliveries = [];

  function subscribe(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const user = userService.getUserById(normalizedUserId);

    function createSubscription(foundUser) {
      if (!foundUser) throw new Error('Usuario no encontrado');
      const subscription = {
        userId: normalizedUserId,
        email: foundUser.email || null,
        enabled: true,
        subscribedAt: new Date(now()).toISOString(),
      };
      subscriptions.set(normalizedUserId, subscription);
      return { ...subscription };
    }

    return user && typeof user.then === 'function' ? user.then(createSubscription) : createSubscription(user);
  }

  function unsubscribe(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const subscription = subscriptions.get(normalizedUserId);
    if (subscription) {
      subscription.enabled = false;
      subscription.unsubscribedAt = new Date(now()).toISOString();
    }
    return subscription ? { ...subscription } : null;
  }

  function getSubscription(userId) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const subscription = subscriptions.get(normalizedUserId);
    return subscription ? { ...subscription } : { userId: normalizedUserId, enabled: false };
  }

  function getWeeklyContent(reference = new Date(now())) {
    const { start, end } = getDateRange(reference);
    const upcomingSessions = sessionService
      .listSessions()
      .filter((session) => {
        const date = new Date(session.fechaProgramada);
        return (
          !Number.isNaN(date.getTime()) &&
          date >= start &&
          date < end &&
          session.estado !== 'cancelada'
        );
      })
      .sort((a, b) => new Date(a.fechaProgramada) - new Date(b.fechaProgramada))
      .slice(0, 5);
    const resources = resourceLibraryService
      .listResources({ includeInactive: false })
      .slice(0, 3);
    const weeklyQuestion = weeklyQuestionService.getCurrentQuestion(reference);

    return {
      period: {
        start: start.toISOString(),
        end: end.toISOString(),
      },
      sessions: upcomingSessions.map((session) => ({
        id: session.id,
        titulo: session.titulo,
        fechaProgramada: session.fechaProgramada,
        tipo: session.tipo,
      })),
      resources: resources.map((resource) => ({
        id: resource.id,
        titulo: resource.titulo,
        descripcion: resource.descripcion,
        tipo: resource.tipo,
      })),
      weeklyQuestion: {
        id: weeklyQuestion.id,
        pregunta: weeklyQuestion.pregunta,
      },
    };
  }

  function renderTemplates(content) {
    const textLines = [
      'Círculos de Cuidado - Newsletter semanal',
      '',
      'Próximas sesiones:',
      ...(content.sessions.length
        ? content.sessions.map(
            (session) => `- ${session.titulo}: ${new Date(session.fechaProgramada).toISOString()}`
          )
        : ['- No hay sesiones programadas en los próximos 7 días.']),
      '',
      'Recursos destacados:',
      ...(content.resources.length
        ? content.resources.map((resource) => `- ${resource.titulo}: ${resource.descripcion}`)
        : ['- Próximamente encontraremos nuevos recursos para ti.']),
      '',
      `Pregunta de la semana: ${content.weeklyQuestion.pregunta}`,
      '',
      'Gracias por cuidar y pedir apoyo cuando lo necesitas.',
    ];
    const sessionHtml = content.sessions.length
      ? content.sessions
          .map(
            (session) =>
              `<li><strong>${escapeHtml(session.titulo)}</strong><br>${escapeHtml(new Date(session.fechaProgramada).toISOString())}</li>`
          )
          .join('')
      : '<li>No hay sesiones programadas en los próximos 7 días.</li>';
    const resourceHtml = content.resources.length
      ? content.resources
          .map(
            (resource) =>
              `<li><strong>${escapeHtml(resource.titulo)}</strong><br>${escapeHtml(resource.descripcion)}</li>`
          )
          .join('')
      : '<li>Próximamente encontraremos nuevos recursos para ti.</li>';
    const html = [
      '<main>',
      '<h1>Círculos de Cuidado - Newsletter semanal</h1>',
      '<h2>Próximas sesiones</h2>',
      `<ul>${sessionHtml}</ul>`,
      '<h2>Recursos destacados</h2>',
      `<ul>${resourceHtml}</ul>`,
      '<h2>Pregunta de la semana</h2>',
      `<p>${escapeHtml(content.weeklyQuestion.pregunta)}</p>`,
      '<p>Gracias por cuidar y pedir apoyo cuando lo necesitas.</p>',
      '</main>',
    ].join('');

    return {
      subject: 'Newsletter semanal de Círculos de Cuidado',
      text: textLines.join('\n'),
      html,
    };
  }

  function previewNewsletter(userId, reference = new Date(now())) {
    const normalizedUserId = String(userId || '').trim();
    if (!normalizedUserId) {
      throw new Error('El identificador del usuario es obligatorio');
    }
    const content = getWeeklyContent(reference);
    return {
      content,
      template: renderTemplates(content),
    };
  }

  function sendWeeklyNewsletter(reference = new Date(now())) {
    const referenceDate = new Date(reference);
    if (Number.isNaN(referenceDate.getTime())) {
      throw new Error('La fecha de referencia no es válida');
    }
    const content = getWeeklyContent(referenceDate);
    const template = renderTemplates(content);
    const recipients = [...subscriptions.values()].filter((subscription) => subscription.enabled);
    const delivery = {
      id: `newsletter-${referenceDate.toISOString().slice(0, 10)}`,
      sentAt: new Date(now()).toISOString(),
      recipientCount: recipients.length,
      subject: template.subject,
    };
    deliveries.push(delivery);
    return {
      ...delivery,
      template,
      recipients: recipients.map((subscription) => subscription.email).filter(Boolean),
    };
  }

  function listDeliveries() {
    return deliveries.map((delivery) => ({ ...delivery }));
  }

  return {
    subscribe,
    unsubscribe,
    getSubscription,
    getWeeklyContent,
    previewNewsletter,
    sendWeeklyNewsletter,
    listDeliveries,
  };
}

module.exports = {
  createNewsletterService,
  getDateRange,
  escapeHtml,
};
