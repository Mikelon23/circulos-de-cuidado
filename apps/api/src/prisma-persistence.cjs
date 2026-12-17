const crypto = require('node:crypto');

const VALID_ROLES = new Set(['cuidador', 'facilitador', 'admin']);
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

function normalizeEmail(email) {
  return String(email ?? '')
    .trim()
    .toLowerCase();
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100_000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, passwordHash) {
  if (!passwordHash || !password) return false;
  const [salt, originalHash] = passwordHash.split(':');
  if (!salt || !originalHash) return false;
  const candidateHash = crypto.pbkdf2Sync(password, salt, 100_000, 64, 'sha512').toString('hex');
  return crypto.timingSafeEqual(
    Buffer.from(candidateHash, 'hex'),
    Buffer.from(originalHash, 'hex')
  );
}

function mapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    nombreReal: row.nombre_real,
    nombreVisible: row.nombre_visible,
    avatarUrl: row.avatar_url,
    rol: row.rol,
    emailVerificado: row.email_verificado,
    emailVerificationToken: row.email_verification_token,
    anonimo: row.anonimo,
    oauthProvider: row.oauth_provider,
    oauthId: row.oauth_id,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function sanitizeUser(user, { publicProfile = false } = {}) {
  const { passwordHash, emailVerificationToken, createdAt, updatedAt, ...safeUser } = user;

  if (publicProfile) {
    return {
      id: safeUser.id,
      nombreVisible: safeUser.anonimo
        ? 'Cuidador anónimo'
        : safeUser.nombreVisible || safeUser.nombreReal || 'Cuidador',
      avatarUrl: safeUser.avatarUrl,
      anonimo: safeUser.anonimo,
      rol: safeUser.rol,
      createdAt,
      updatedAt,
    };
  }

  return { ...safeUser, createdAt, updatedAt };
}

function isPrismaError(error, code) {
  return error && error.code === code;
}

function createPrismaUserService({
  prisma,
  authService,
  sendPasswordResetEmail = () => {},
  now = () => Date.now(),
  passwordResetTtlMs = PASSWORD_RESET_TTL_MS,
} = {}) {
  if (!prisma?.usuarios || !authService) {
    throw new Error('Se requiere Prisma y un servicio de autenticación');
  }

  const passwordResetTokens = new Map();
  const users = prisma.usuarios;

  async function findUser(where) {
    const row = await users.findFirst({ where });
    return row ? mapUser(row) : null;
  }

  return {
    async registerUser(payload = {}) {
      const email = normalizeEmail(payload.email);
      const role = String(payload.role || 'cuidador').toLowerCase();
      const oauthProvider = payload.oauthProvider
        ? String(payload.oauthProvider).toLowerCase()
        : null;
      const oauthId = payload.oauthId ? String(payload.oauthId) : null;
      const password = typeof payload.password === 'string' ? payload.password : '';
      const passwordConfirmation = payload.passwordConfirmation ?? payload.confirmPassword;

      if (!email) throw new Error('El email es obligatorio');
      if (email.length > 255 || !EMAIL_PATTERN.test(email)) {
        throw new Error('El email no es válido');
      }
      if (!VALID_ROLES.has(role)) throw new Error('El rol no es válido');
      if (await users.findUnique({ where: { email } })) {
        throw new Error('El email ya está registrado');
      }

      const isOAuthUser = Boolean(oauthProvider && oauthId);
      if (!isOAuthUser && !password) {
        throw new Error('La contraseña es obligatoria para registros locales');
      }
      if (!isOAuthUser && password.length < MIN_PASSWORD_LENGTH) {
        throw new Error(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`);
      }
      if (!isOAuthUser && passwordConfirmation !== undefined && password !== passwordConfirmation) {
        throw new Error('Las contraseñas no coinciden');
      }

      const id = crypto.randomUUID();
      const verificationToken =
        !isOAuthUser && payload.emailVerified !== true
          ? crypto.randomBytes(32).toString('hex')
          : null;
      let created;
      try {
        created = await users.create({
          data: {
            id,
            email,
            password_hash: isOAuthUser ? null : hashPassword(password),
            nombre_real: payload.nombreReal ?? null,
            nombre_visible: payload.nombreVisible ?? null,
            avatar_url:
              payload.avatarUrl ??
              `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(id)}`,
            rol: role,
            email_verificado: isOAuthUser ? (payload.emailVerified ?? true) : false,
            email_verification_token: verificationToken,
            anonimo: payload.anonimo ?? false,
            oauth_provider: isOAuthUser ? oauthProvider : 'local',
            oauth_id: isOAuthUser ? oauthId : null,
          },
        });
      } catch (error) {
        if (isPrismaError(error, 'P2002')) {
          throw new Error('El email ya está registrado');
        }
        throw error;
      }
      const safeUser = sanitizeUser(mapUser(created));
      return verificationToken ? { ...safeUser, verificationToken } : safeUser;
    },

    async verifyEmail(token) {
      if (typeof token !== 'string' || !token) {
        throw new Error('El token de verificación es obligatorio');
      }
      const user = await users.findFirst({ where: { email_verification_token: token } });
      if (!user) throw new Error('El token de verificación no es válido');
      return sanitizeUser(
        mapUser(
          await users.update({
            where: { id: user.id },
            data: { email_verificado: true, email_verification_token: null },
          })
        )
      );
    },

    async requestPasswordReset(email) {
      const normalizedEmail = normalizeEmail(email);
      const user = await findUser({
        email: normalizedEmail,
        oauth_provider: 'local',
      });
      const message = 'Si el email existe, recibirás instrucciones para recuperar tu contraseña';
      if (!user) return { message };

      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const expiresAt = now() + passwordResetTtlMs;
      passwordResetTokens.set(tokenHash, { userId: user.id, expiresAt });
      sendPasswordResetEmail({ email: user.email, token, expiresAt });
      return { message, resetToken: token };
    },

    async resetPassword(token, password, passwordConfirmation) {
      if (typeof token !== 'string' || !token) {
        throw new Error('El token de recuperación es obligatorio');
      }
      if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
        throw new Error(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`);
      }
      if (passwordConfirmation !== undefined && password !== passwordConfirmation) {
        throw new Error('Las contraseñas no coinciden');
      }

      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const resetRequest = passwordResetTokens.get(tokenHash);
      passwordResetTokens.delete(tokenHash);
      if (!resetRequest || resetRequest.expiresAt <= now()) {
        throw new Error('El token de recuperación no es válido o ha expirado');
      }

      const user = await users.findUnique({ where: { id: resetRequest.userId } });
      if (!user || user.oauth_provider !== 'local') {
        throw new Error('El token de recuperación no es válido o ha expirado');
      }
      return sanitizeUser(
        mapUser(
          await users.update({
            where: { id: user.id },
            data: { password_hash: hashPassword(password) },
          })
        )
      );
    },

    async loginUser(payload = {}) {
      const email = normalizeEmail(payload.email);
      const password = typeof payload.password === 'string' ? payload.password : '';
      if (!email) throw new Error('El email es obligatorio');

      const user = await findUser({ email });
      if (!user) throw new Error('Credenciales inválidas');
      if (user.oauthProvider !== 'local') {
        if (!password && user.oauthProvider) {
          return { user: sanitizeUser(user), ...authService.issueTokens(user) };
        }
        throw new Error('Este usuario usa autenticación OAuth');
      }
      if (!user.emailVerificado) throw new Error('El email no está verificado');
      if (!password || !verifyPassword(password, user.passwordHash)) {
        throw new Error('Credenciales inválidas');
      }
      return { user: sanitizeUser(user), ...authService.issueTokens(user) };
    },

    async getUserById(id) {
      if (!id) return null;
      const row = await users.findUnique({ where: { id: String(id) } });
      return row ? sanitizeUser(mapUser(row)) : null;
    },

    async getUserByEmail(email) {
      const normalizedEmail = normalizeEmail(email);
      if (!normalizedEmail) return null;
      const row = await users.findUnique({ where: { email: normalizedEmail } });
      return row ? sanitizeUser(mapUser(row)) : null;
    },

    async getUserByOAuth(provider, providerId) {
      const user = await findUser({
        oauth_provider: String(provider || '').toLowerCase(),
        oauth_id: String(providerId || ''),
      });
      return user ? sanitizeUser(user) : null;
    },

    async updateUserProfile(id, updates = {}) {
      const existing = await users.findUnique({ where: { id: String(id || '') } });
      if (!existing) throw new Error('Usuario no encontrado');

      if (
        updates.nombreVisible !== undefined &&
        updates.nombreVisible !== null &&
        typeof updates.nombreVisible !== 'string'
      ) {
        throw new Error('El nombre visible no es válido');
      }
      const nombreVisible =
        updates.nombreVisible === undefined
          ? existing.nombre_visible
          : updates.nombreVisible?.trim() || null;
      if (nombreVisible && nombreVisible.length > 255) {
        throw new Error('El nombre visible no puede superar 255 caracteres');
      }
      if (updates.anonimo !== undefined && typeof updates.anonimo !== 'boolean') {
        throw new Error('La configuración de anonimato no es válida');
      }
      if (
        updates.avatarUrl !== undefined &&
        updates.avatarUrl !== null &&
        typeof updates.avatarUrl !== 'string'
      ) {
        throw new Error('El avatar no es válido');
      }

      try {
        const updated = await users.update({
          where: { id: String(id) },
          data: {
            ...(updates.nombreVisible !== undefined && { nombre_visible: nombreVisible }),
            ...(updates.anonimo !== undefined && { anonimo: updates.anonimo }),
            ...(updates.avatarUrl !== undefined && {
              avatar_url:
                updates.avatarUrl?.trim() ||
                `https://api.dicebear.com/9.x/identicon/svg?seed=${encodeURIComponent(id)}`,
            }),
          },
        });
        return sanitizeUser(mapUser(updated));
      } catch (error) {
        if (isPrismaError(error, 'P2025')) throw new Error('Usuario no encontrado');
        throw error;
      }
    },

    async listUsers() {
      const rows = await users.findMany({ orderBy: { created_at: 'asc' } });
      return rows.map((row) => sanitizeUser(mapUser(row), { publicProfile: true }));
    },
  };
}

function mapCheckIn(row) {
  if (!row) return null;
  return {
    id: row.id,
    usuarioId: row.usuario_id,
    pregunta: row.pregunta,
    escala: row.escala,
    nota: row.nota,
    emoji: row.emoji,
    respondidoEn: row.respondido_en.toISOString(),
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function sanitizeCheckIn(checkIn) {
  return {
    ...checkIn,
    emoji: checkIn.emoji ?? null,
  };
}

function createPrismaCheckInService({ prisma } = {}) {
  if (!prisma?.check_ins_emocionales) {
    throw new Error('Se requiere el modelo Prisma de check-ins');
  }

  const checkIns = prisma.check_ins_emocionales;

  function normalizePeriod(periodInput) {
    const period = ['week', '7days', 'semana'].includes(periodInput)
      ? 'week'
      : ['month', '30days', 'mes'].includes(periodInput)
        ? 'month'
        : periodInput;
    if (!['week', 'month', 'all'].includes(period)) {
      throw new Error('El período debe ser semana, mes o todo');
    }
    return period;
  }

  function normalizePayload(payload) {
    const usuarioId = String(payload.usuarioId || '').trim();
    const pregunta = String(payload.pregunta || '').trim();
    const escala = Number(payload.escala);
    const nota = payload.nota ? String(payload.nota).trim() : null;
    const emoji = payload.emoji ? String(payload.emoji).trim() : null;
    const respondidoEn = payload.respondidoEn ? new Date(payload.respondidoEn) : new Date();

    if (!usuarioId) throw new Error('El identificador del usuario es obligatorio');
    if (!pregunta) throw new Error('La pregunta del check-in es obligatoria');
    if (!Number.isInteger(escala) || escala < 1 || escala > 10) {
      throw new Error('La escala debe ser un entero entre 1 y 10');
    }
    if (Number.isNaN(respondidoEn.getTime())) {
      throw new Error('La fecha del check-in no es válida');
    }
    return { usuarioId, pregunta, escala, nota, emoji, respondidoEn };
  }

  return {
    async createCheckIn(payload = {}) {
      const normalized = normalizePayload(payload);
      const created = await checkIns.create({
        data: {
          id: crypto.randomUUID(),
          usuario_id: normalized.usuarioId,
          pregunta: normalized.pregunta,
          escala: normalized.escala,
          nota: normalized.nota,
          emoji: normalized.emoji,
          respondido_en: normalized.respondidoEn,
        },
      });
      return sanitizeCheckIn(mapCheckIn(created));
    },

    async getCheckIn(checkInId) {
      if (!checkInId) throw new Error('El identificador del check-in es obligatorio');
      const row = await checkIns.findUnique({ where: { id: checkInId } });
      if (!row) throw new Error('Check-in no encontrado');
      return sanitizeCheckIn(mapCheckIn(row));
    },

    async listCheckIns() {
      const rows = await checkIns.findMany();
      return rows.map((row) => sanitizeCheckIn(mapCheckIn(row)));
    },

    async listCheckInsByUser(usuarioId, options = {}) {
      if (!usuarioId) throw new Error('El identificador del usuario es obligatorio');
      const period = normalizePeriod(options.period || 'all');
      const reference = options.now ? new Date(options.now) : new Date();
      if (Number.isNaN(reference.getTime())) {
        throw new Error('La fecha de referencia no es válida');
      }

      const where = { usuario_id: String(usuarioId).trim() };
      if (period !== 'all') {
        const start = new Date(reference);
        start.setHours(0, 0, 0, 0);
        start.setDate(start.getDate() - (period === 'week' ? 6 : 29));
        where.respondido_en = { gte: start, lte: reference };
      }

      const rows = await checkIns.findMany({
        where,
        orderBy: { respondido_en: 'desc' },
      });
      return rows.map((row) => sanitizeCheckIn(mapCheckIn(row)));
    },

    async updateCheckIn(checkInId, updates = {}) {
      if (!checkInId) throw new Error('El identificador del check-in es obligatorio');
      const currentRow = await checkIns.findUnique({ where: { id: checkInId } });
      if (!currentRow) throw new Error('Check-in no encontrado');
      const current = mapCheckIn(currentRow);
      const normalized = normalizePayload({
        ...current,
        ...updates,
        usuarioId: updates.usuarioId ?? current.usuarioId,
        pregunta: updates.pregunta ?? current.pregunta,
        escala: updates.escala ?? current.escala,
      });

      try {
        const updated = await checkIns.update({
          where: { id: checkInId },
          data: {
            usuario_id: normalized.usuarioId,
            pregunta: normalized.pregunta,
            escala: normalized.escala,
            nota: normalized.nota,
            emoji: normalized.emoji,
            respondido_en: normalized.respondidoEn,
          },
        });
        return sanitizeCheckIn(mapCheckIn(updated));
      } catch (error) {
        if (isPrismaError(error, 'P2025')) throw new Error('Check-in no encontrado');
        throw error;
      }
    },

    async deleteCheckIn(checkInId) {
      if (!checkInId) throw new Error('El identificador del check-in es obligatorio');
      try {
        return sanitizeCheckIn(mapCheckIn(await checkIns.delete({ where: { id: checkInId } })));
      } catch (error) {
        if (isPrismaError(error, 'P2025')) throw new Error('Check-in no encontrado');
        throw error;
      }
    },
  };
}

function createPrismaClient() {
  if (!process.env.DATABASE_URL) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('DATABASE_URL es obligatorio en producción');
    }
    if (process.env.NODE_ENV !== 'test') {
      console.warn('DATABASE_URL is unset; API data is held in memory for local development.');
    }
    return null;
  }

  const { PrismaClient } = require('@prisma/client');
  return new PrismaClient();
}

module.exports = {
  createPrismaCheckInService,
  createPrismaClient,
  createPrismaUserService,
};
