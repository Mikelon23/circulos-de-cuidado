const test = require('node:test');
const assert = require('node:assert/strict');
const { createAuthService } = require('../apps/api/src/auth.cjs');
const {
  createPrismaCheckInService,
  createPrismaUserService,
} = require('../apps/api/src/prisma-persistence.cjs');

function createPrismaStore() {
  const users = [];
  const checkIns = [];

  const prisma = {
    usuarios: {
      async findUnique({ where }) {
        return (
          users.find((row) => Object.entries(where).every(([key, value]) => row[key] === value)) ||
          null
        );
      },
      async findFirst({ where }) {
        return (
          users.find((row) => Object.entries(where).every(([key, value]) => row[key] === value)) ||
          null
        );
      },
      async findMany() {
        return [...users];
      },
      async create({ data }) {
        if (users.some((row) => row.email === data.email)) {
          throw Object.assign(new Error('Unique constraint'), { code: 'P2002' });
        }
        const now = new Date();
        const row = { ...data, created_at: now, updated_at: now };
        users.push(row);
        return row;
      },
      async update({ where, data }) {
        const row = users.find((candidate) => candidate.id === where.id);
        if (!row) throw Object.assign(new Error('Not found'), { code: 'P2025' });
        Object.assign(row, data, { updated_at: new Date() });
        return row;
      },
    },
    check_ins_emocionales: {
      async create({ data }) {
        const now = new Date();
        const row = { ...data, created_at: now, updated_at: now };
        checkIns.push(row);
        return row;
      },
      async findUnique({ where }) {
        return checkIns.find((row) => row.id === where.id) || null;
      },
      async findMany({ where = {}, orderBy } = {}) {
        let rows = checkIns.filter((row) => {
          if (where.usuario_id && row.usuario_id !== where.usuario_id) return false;
          if (where.respondido_en) {
            const timestamp = row.respondido_en.getTime();
            if (timestamp < where.respondido_en.gte.getTime()) return false;
            if (timestamp > where.respondido_en.lte.getTime()) return false;
          }
          return true;
        });
        if (orderBy?.respondido_en === 'desc') {
          rows = [...rows].sort((a, b) => b.respondido_en - a.respondido_en);
        }
        return rows;
      },
      async update({ where, data }) {
        const row = checkIns.find((candidate) => candidate.id === where.id);
        if (!row) throw Object.assign(new Error('Not found'), { code: 'P2025' });
        Object.assign(row, data, { updated_at: new Date() });
        return row;
      },
      async delete({ where }) {
        const index = checkIns.findIndex((candidate) => candidate.id === where.id);
        if (index === -1) throw Object.assign(new Error('Not found'), { code: 'P2025' });
        return checkIns.splice(index, 1)[0];
      },
    },
  };

  return prisma;
}

test('usuarios y verificación de email sobreviven a nuevas instancias del servicio', async () => {
  const prisma = createPrismaStore();
  let userService;
  const authService = createAuthService({
    secret: 'test-secret',
    findUserById: (id) => userService.getUserById(id),
  });
  userService = createPrismaUserService({ prisma, authService });

  const registered = await userService.registerUser({
    email: ' caregiver@example.com ',
    password: 'strong-password',
    emailVerified: false,
  });
  userService = createPrismaUserService({ prisma, authService });

  const verified = await userService.verifyEmail(registered.verificationToken);
  assert.equal(verified.email, 'caregiver@example.com');
  assert.equal(verified.emailVerificado, true);

  const login = await userService.loginUser({
    email: 'caregiver@example.com',
    password: 'strong-password',
  });
  assert.equal(login.user.id, registered.id);
  assert.equal((await userService.getUserById(registered.id)).email, registered.email);
});

test('check-ins persisten, conservan emoji y listan historial por usuario', async () => {
  const prisma = createPrismaStore();
  const usuarioId = '6d6552e8-e78b-4ee4-831b-0491f38596a9';
  await prisma.usuarios.create({
    data: {
      id: usuarioId,
      email: 'checkin@example.com',
      rol: 'cuidador',
    },
  });
  const checkInService = createPrismaCheckInService({ prisma });
  const created = await checkInService.createCheckIn({
    usuarioId,
    pregunta: '¿Cómo te sientes hoy?',
    escala: 5,
    emoji: '🙂',
    respondidoEn: '2026-12-16T12:00:00.000Z',
  });

  const restartedService = createPrismaCheckInService({ prisma });
  const history = await restartedService.listCheckInsByUser(usuarioId, {
    period: 'month',
    now: '2026-12-16T23:59:59.000Z',
  });
  assert.equal(history.length, 1);
  assert.equal(history[0].id, created.id);
  assert.equal(history[0].emoji, '🙂');

  const updated = await restartedService.updateCheckIn(created.id, { escala: 7 });
  assert.equal(updated.escala, 7);
  assert.equal((await restartedService.getCheckIn(created.id)).escala, 7);
});
