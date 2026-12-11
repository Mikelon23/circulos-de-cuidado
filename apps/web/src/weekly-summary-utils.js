export function formatWeeklySummary(summary = {}) {
  const sessions = Number(summary.sessionsCount) || 0;
  const messages = Number(summary.messagesCount) || 0;
  const wellbeing =
    summary.wellbeingAverage === null ||
    summary.wellbeingAverage === undefined
      ? 'sin datos'
      : `${Number(summary.wellbeingAverage).toFixed(1)}/10`;
  return `Esta semana en tu círculo: ${sessions} sesiones, ${messages} mensajes, tu bienestar: ${wellbeing}.`;
}
