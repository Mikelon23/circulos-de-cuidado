export function normalizeFacilitatorRatingInput(payload = {}) {
  const facilitatorId =
    typeof payload.facilitatorId === 'string' ? payload.facilitatorId.trim() : '';
  const sessionId =
    typeof payload.sessionId === 'string' ? payload.sessionId.trim() : '';
  const score = Number(payload.score);
  const comment =
    typeof payload.comment === 'string'
      ? payload.comment.trim()
      : typeof payload.comentario === 'string'
        ? payload.comentario.trim()
        : '';

  if (!facilitatorId) throw new Error('Selecciona un facilitador.');
  if (!sessionId) throw new Error('Selecciona una sesión.');
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    throw new Error('La puntuación debe estar entre 1 y 5.');
  }
  if (comment.length > 1000) {
    throw new Error('El comentario debe tener 1000 caracteres o menos.');
  }
  return {
    facilitatorId,
    sessionId,
    score,
    comment: comment || null,
  };
}

export function calculateRatingAverage(reviews = []) {
  if (!Array.isArray(reviews) || reviews.length === 0) return null;
  const validScores = reviews
    .map((review) => Number(review.score))
    .filter((score) => Number.isInteger(score) && score >= 1 && score <= 5);
  if (!validScores.length) return null;
  return validScores.reduce((total, score) => total + score, 0) / validScores.length;
}
