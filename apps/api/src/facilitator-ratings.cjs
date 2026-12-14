const crypto = require('node:crypto');

function createFacilitatorRatingService({ facilitatorService } = {}) {
  if (!facilitatorService || typeof facilitatorService.listFacilitators !== 'function') {
    throw new Error('Se requiere un servicio de facilitadores válido');
  }

  const ratings = [];

  function assertFacilitator(facilitatorId) {
    const normalizedId = String(facilitatorId || '').trim();
    if (!normalizedId) {
      throw new Error('El facilitador es obligatorio');
    }
    const facilitator = facilitatorService
      .listFacilitators()
      .find((candidate) => candidate.id === normalizedId);
    if (!facilitator) {
      throw new Error('Facilitador no encontrado');
    }
    if (facilitator.activo === false) {
      throw new Error('El facilitador no está activo');
    }
    return facilitator;
  }

  function createRating(payload = {}) {
    const facilitatorId = String(payload.facilitatorId || '').trim();
    const sessionId = String(payload.sessionId || '').trim();
    const reviewerId = String(payload.reviewerId || '').trim();
    const score = Number(payload.score ?? payload.rating);
    const comment = payload.comment
      ? String(payload.comment).trim()
      : payload.comentario
        ? String(payload.comentario).trim()
        : null;

    assertFacilitator(facilitatorId);
    if (!sessionId) {
      throw new Error('La sesión es obligatoria');
    }
    if (!reviewerId) {
      throw new Error('El participante es obligatorio');
    }
    if (!Number.isInteger(score) || score < 1 || score > 5) {
      throw new Error('La puntuación debe ser un entero entre 1 y 5');
    }
    if (comment && comment.length > 1000) {
      throw new Error('El comentario debe tener 1000 caracteres o menos');
    }
    if (
      ratings.some(
        (rating) =>
          rating.facilitatorId === facilitatorId &&
          rating.sessionId === sessionId &&
          rating.reviewerId === reviewerId
      )
    ) {
      throw new Error('Ya calificaste a este facilitador en esta sesión');
    }

    const now = new Date().toISOString();
    const rating = {
      id: crypto.randomUUID(),
      facilitatorId,
      sessionId,
      reviewerId,
      score,
      comment,
      createdAt: now,
      updatedAt: now,
    };
    ratings.push(rating);
    return sanitizeRating(rating);
  }

  function sanitizeRating(rating) {
    return {
      id: rating.id,
      facilitatorId: rating.facilitatorId,
      sessionId: rating.sessionId,
      score: rating.score,
      comment: rating.comment,
      createdAt: rating.createdAt,
      updatedAt: rating.updatedAt,
    };
  }

  function listRatings(facilitatorId) {
    const normalizedId = String(facilitatorId || '').trim();
    if (!normalizedId) {
      throw new Error('El facilitador es obligatorio');
    }
    assertFacilitator(normalizedId);
    return ratings
      .filter((rating) => rating.facilitatorId === normalizedId)
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .map(sanitizeRating);
  }

  function getSummary(facilitatorId) {
    const normalizedId = String(facilitatorId || '').trim();
    if (!normalizedId) {
      throw new Error('El facilitador es obligatorio');
    }
    const facilitator = assertFacilitator(normalizedId);
    const publicRatings = listRatings(normalizedId);
    const average =
      publicRatings.length
        ? publicRatings.reduce((total, rating) => total + rating.score, 0) /
          publicRatings.length
        : null;
    const distribution = [1, 2, 3, 4, 5].map((score) => ({
      score,
      count: publicRatings.filter((rating) => rating.score === score).length,
    }));
    return {
      facilitatorId: normalizedId,
      facilitatorUsuarioId: facilitator.usuarioId,
      average: average === null ? null : Number(average.toFixed(2)),
      reviewCount: publicRatings.length,
      distribution,
    };
  }

  return {
    createRating,
    listRatings,
    getSummary,
  };
}

module.exports = {
  createFacilitatorRatingService,
};
