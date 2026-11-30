const crypto = require('node:crypto');

const WEEKLY_QUESTIONS = [
  '¿Qué necesitas hoy que antes te costaba pedir?',
  '¿Qué pequeño acto de cuidado te hizo sentir menos sola esta semana?',
  '¿Qué límite te ayudó a proteger tu energía?',
  '¿Qué te gustaría que los demás cuidadores entendieran mejor?',
];

function getWeekKey(reference = new Date()) {
  const date = new Date(reference);
  if (Number.isNaN(date.getTime())) {
    throw new Error('La fecha de referencia no es válida');
  }
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function createWeeklyQuestionService({ now = () => Date.now() } = {}) {
  const answers = new Map();

  function getCurrentQuestion(reference = new Date(now())) {
    const date = new Date(reference);
    if (Number.isNaN(date.getTime())) {
      throw new Error('La fecha de referencia no es válida');
    }
    const weekKey = getWeekKey(date);
    const start = new Date(date);
    start.setUTCHours(0, 0, 0, 0);
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
    const index = Math.abs(
      Math.floor((start.getTime() - Date.UTC(2026, 0, 5)) / (7 * 86400000))
    ) % WEEKLY_QUESTIONS.length;
    return {
      id: weekKey,
      weekKey,
      pregunta: WEEKLY_QUESTIONS[index],
      startsAt: start.toISOString(),
    };
  }

  function addAnswer(payload = {}, reference = new Date(now())) {
    const contenido = String(payload.contenido ?? '').trim();
    if (!contenido) {
      throw new Error('La respuesta es obligatoria');
    }
    if (contenido.length > 1000) {
      throw new Error('La respuesta debe tener 1000 caracteres o menos');
    }
    const question = getCurrentQuestion(reference);
    const answer = {
      id: crypto.randomUUID(),
      questionId: question.id,
      contenido,
      authorLabel: 'Cuidador anónimo',
      createdAt: new Date(now()).toISOString(),
    };
    const questionAnswers = answers.get(question.id) || [];
    questionAnswers.push(answer);
    answers.set(question.id, questionAnswers);
    return { ...answer };
  }

  function listAnswers(reference = new Date(now())) {
    const question = getCurrentQuestion(reference);
    return (answers.get(question.id) || [])
      .slice()
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map((answer) => ({ ...answer }));
  }

  return {
    getCurrentQuestion,
    addAnswer,
    listAnswers,
  };
}

module.exports = {
  createWeeklyQuestionService,
  getWeekKey,
  WEEKLY_QUESTIONS,
};
