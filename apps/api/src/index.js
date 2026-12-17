import express from 'express';
import { createHealthCheck } from '@circulos/shared';
import { createUserService } from './users.cjs';
import { createCaregiverProfileService } from './caregiver-profiles.cjs';
import { createCircleService } from './circles.cjs';
import { createCircleMemberService } from './circle-members.cjs';
import { createFacilitatorService } from './facilitators.cjs';
import { createAuthService, requireAuth } from './auth.cjs';
import { createOAuthService } from './oauth.cjs';
import pkg from './matching.cjs';
const { generateCircles } = pkg;
import { createWaitingQueueService } from './waiting-queue.cjs';
import { createAdminDashboardService } from './admin-dashboard.cjs';
import { createCircleSuggestionService } from './circle-suggestions.cjs';
import { createCircleChangeService } from './circle-change.cjs';
import { createCircleWorkflowService } from './circle-workflow.cjs';
import { createSessionService } from './sessions.cjs';
import { createAttendanceService } from './attendance.cjs';
import { createAbandonmentAlertService } from './abandonment-alerts.cjs';
import { createSessionThemeService } from './session-themes.cjs';
import { createCheckInEmotionalService } from './check-ins.cjs';
import { createRiskAlertService } from './risk-alerts.cjs';
import { createGratitudeService } from './gratitudes.cjs';
import { createWellbeingDashboardService } from './wellbeing-dashboard.cjs';
import { createBurnoutSignalsService } from './burnout-signals.cjs';
import { createProfessionalResourcesService } from './professional-resources.cjs';
import { createAchievementsService } from './achievements.cjs';
import { createSharedDiaryService } from './shared-diary.cjs';
import { createRapidSupportService } from './rapid-support.cjs';
import { createPublicStoriesService } from './public-stories.cjs';
import { createWeeklyQuestionService } from './weekly-questions.cjs';
import { createResourceLibraryService } from './resource-library.cjs';
import { createDailyTipService } from './daily-tips.cjs';
import { createMentoringService } from './mentoring.cjs';
import { createNewsletterService } from './newsletter.cjs';
import { createWebPushService } from './web-push.cjs';
import { createEmailNotificationService } from './email-notifications.cjs';
import { createDoNotDisturbService } from './do-not-disturb.cjs';
import { createNotificationPreferencesService } from './notification-preferences.cjs';
import { createEmpathicNudgesService } from './empathic-nudges.cjs';
import { createWeeklySummaryService } from './weekly-summary.cjs';
import { createFacilitatorDashboardService } from './facilitator-dashboard.cjs';
import { createFacilitatorTrainingService } from './facilitator-training.cjs';
import { createFacilitatorSupervisionService } from './facilitator-supervision.cjs';
import { createFacilitatorRatingService } from './facilitator-ratings.cjs';
import { createImpactReportService } from './impact-report.cjs';
import { createMessageService } from './messages.cjs';
import persistence from './prisma-persistence.cjs';
import {
  createCorsMiddleware,
  createInputSanitizationMiddleware,
  createRateLimitMiddleware,
} from './security.cjs';

const {
  createPrismaCheckInService,
  createPrismaClient,
  createPrismaUserService,
} = persistence;
const app = express();
const port = process.env.PORT || 3000;
const prisma = createPrismaClient();
let userService;
const authService = createAuthService({
  findUserById: (id) => userService?.getUserById(id),
});
userService = prisma
  ? createPrismaUserService({ prisma, authService })
  : createUserService({ authService });
const oauthService = createOAuthService({ userService, authService });
const caregiverProfileService = createCaregiverProfileService();
const circleService = createCircleService();
const circleMemberService = createCircleMemberService();
const facilitatorService = createFacilitatorService();
const sessionService = createSessionService();
const attendanceService = createAttendanceService({
  getSession: (id) => sessionService.getSession(id),
});
const messageService = createMessageService();
const sessionThemeService = createSessionThemeService();
const checkInEmotionalService = prisma
  ? createPrismaCheckInService({ prisma })
  : createCheckInEmotionalService();
const gratitudeService = createGratitudeService();
const burnoutSignalsService = createBurnoutSignalsService();
const professionalResourcesService = createProfessionalResourcesService();
const wellbeingDashboardService = createWellbeingDashboardService({
  checkInService: checkInEmotionalService,
  sessionService,
  attendanceService,
  memberService: circleMemberService,
});
const achievementsService = createAchievementsService({
  userService,
  memberService: circleMemberService,
  wellbeingDashboardService,
});
const sharedDiaryService = createSharedDiaryService({
  circleService,
  memberService: circleMemberService,
});
const rapidSupportService = createRapidSupportService({
  circleService,
  memberService: circleMemberService,
});
const publicStoriesService = createPublicStoriesService();
const weeklyQuestionService = createWeeklyQuestionService();
const resourceLibraryService = createResourceLibraryService();
const dailyTipService = createDailyTipService();
const mentoringService = createMentoringService({ facilitatorService });
const newsletterService = createNewsletterService({
  userService,
  sessionService,
  resourceLibraryService,
  weeklyQuestionService,
});
const webPushService = createWebPushService();
const emailNotificationService = createEmailNotificationService();
const doNotDisturbService = createDoNotDisturbService();
const notificationPreferencesService = createNotificationPreferencesService();
const empathicNudgesService = createEmpathicNudgesService({
  checkInService: checkInEmotionalService,
  preferencesService: notificationPreferencesService,
  doNotDisturbService,
});
const weeklySummaryService = createWeeklySummaryService({
  sessionService,
  messageService,
  wellbeingDashboardService,
  circleService,
  memberService: circleMemberService,
});
const facilitatorTrainingService = createFacilitatorTrainingService({
  facilitatorService,
});
const facilitatorSupervisionService = createFacilitatorSupervisionService({
  facilitatorService,
});
const facilitatorRatingService = createFacilitatorRatingService({
  facilitatorService,
});
const waitingQueueService = createWaitingQueueService();
const circleSuggestionService = createCircleSuggestionService();
const circleChangeService = createCircleChangeService();
const circleWorkflowService = createCircleWorkflowService({
  generateCircles,
  circleService,
  memberService: circleMemberService,
  suggestionService: circleSuggestionService,
  waitingQueueService,
});
const abandonmentAlertService = createAbandonmentAlertService({
  sessionService,
  attendanceService,
  circleService,
  memberService: circleMemberService,
  facilitatorService,
});
const riskAlertService = createRiskAlertService({
  checkInService: checkInEmotionalService,
  circleService,
  memberService: circleMemberService,
  facilitatorService,
});
const impactReportService = createImpactReportService({
  circleService,
  memberService: circleMemberService,
  sessionService,
  attendanceService,
  checkInService: checkInEmotionalService,
  riskAlertService,
  professionalResourcesService,
});
const adminDashboardService = createAdminDashboardService({
  circleService,
  memberService: circleMemberService,
  facilitatorService,
  abandonmentAlertService,
  riskAlertService,
});
const facilitatorDashboardService = createFacilitatorDashboardService({
  facilitatorService,
  circleService,
  memberService: circleMemberService,
  sessionService,
  riskAlertService,
  abandonmentAlertService,
});

app.use(createCorsMiddleware());
app.use(createRateLimitMiddleware());
app.use(express.json({ limit: '100kb' }));
app.use(createInputSanitizationMiddleware());

function requireAdmin(req, res, next) {
  if (req.auth?.rol !== 'admin') {
    return res.status(403).json({ error: 'Se requieren permisos de administrador' });
  }
  return next();
}

app.get('/health', (_req, res) => {
  res.json(createHealthCheck('api'));
});

app.post('/api/v1/users/register', async (req, res) => {
  if (String(req.body?.role || '').trim().toLowerCase() === 'admin') {
    return res.status(403).json({
      error: 'El rol de administrador no se puede asignar durante el registro',
    });
  }

  try {
    const created = await userService.registerUser(req.body || {});
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/users/verify-email', async (req, res) => {
  try {
    const verified = await userService.verifyEmail(req.body?.token);
    res.json({ data: verified });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/users/forgot-password', async (req, res) => {
  try {
    const result = await userService.requestPasswordReset(req.body?.email);
    res.json({ data: { message: result.message } });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/users/reset-password', async (req, res) => {
  try {
    const user = await userService.resetPassword(
      req.body?.token,
      req.body?.password,
      req.body?.passwordConfirmation ?? req.body?.confirmPassword
    );
    res.json({ data: { user } });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/users/login', async (req, res) => {
  try {
    const auth = await userService.loginUser(req.body || {});
    res.json({ data: auth });
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
});

app.post('/api/v1/auth/refresh', async (req, res) => {
  try {
    const tokens = await authService.refreshTokens(req.body?.refreshToken);
    res.json({ data: tokens });
  } catch (error) {
    res.status(401).json({ error: error.message });
  }
});

app.get('/api/v1/auth/:provider', (req, res) => {
  try {
    const baseUrl = process.env.API_PUBLIC_URL || `http://localhost:${port}`;
    const redirectUri = `${baseUrl}/api/v1/auth/${req.params.provider}/callback`;
    res.redirect(oauthService.begin(req.params.provider, redirectUri));
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/auth/:provider/callback', async (req, res) => {
  try {
    const baseUrl = process.env.API_PUBLIC_URL || `http://localhost:${port}`;
    const redirectUri = `${baseUrl}/api/v1/auth/${req.params.provider}/callback`;
    const auth = await oauthService.complete(req.params.provider, {
      code: req.query.code,
      state: req.query.state,
      redirectUri,
    });
    const webUrl = process.env.WEB_PUBLIC_URL || 'http://localhost:5173';
    const frontendCallback = new URL('/oauth/callback', webUrl);
    frontendCallback.hash = new URLSearchParams({
      accessToken: auth.accessToken,
      refreshToken: auth.refreshToken,
    }).toString();
    res.redirect(frontendCallback.toString());
  } catch (error) {
    const webUrl = process.env.WEB_PUBLIC_URL || 'http://localhost:5173';
    const frontendCallback = new URL('/oauth/callback', webUrl);
    frontendCallback.searchParams.set('error', error.message);
    res.redirect(frontendCallback.toString());
  }
});

app.get('/api/v1/users/me', requireAuth(authService), async (req, res) => {
  let user;
  try {
    user = await userService.getUserById(req.auth.sub);
  } catch (error) {
    console.error('Failed to load user:', error);
    return res.status(503).json({ error: 'No se pudo cargar el usuario' });
  }

  if (!user) {
    return res.status(401).json({ error: 'El usuario no existe' });
  }

  return res.json({ data: user });
});

app.post('/api/v1/check-ins', requireAuth(authService), async (req, res) => {
  try {
    const created = await checkInEmotionalService.createCheckIn({
      usuarioId: req.auth.sub,
      pregunta: req.body?.pregunta || '¿Cómo te sientes hoy?',
      escala: req.body?.escala ?? req.body?.score,
      nota: req.body?.nota,
      emoji: req.body?.emoji,
      respondidoEn: req.body?.respondidoEn,
    });

    const riskAlert = await riskAlertService.evaluateCheckIn(created);
    return res.status(201).json({ data: { ...created, riskAlert } });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/check-ins/me', requireAuth(authService), async (req, res) => {
  try {
    const history = await checkInEmotionalService.listCheckInsByUser(req.auth.sub, {
      period: req.query.period,
      now: req.query.now,
    });
    return res.json({ data: history });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/wellbeing/dashboard', requireAuth(authService), async (req, res) => {
  try {
    const dashboard = await wellbeingDashboardService.getDashboard(req.auth.sub, {
      period: req.query.period,
      now: req.query.now,
    });
    return res.json({ data: dashboard });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/gratitudes', requireAuth(authService), (req, res) => {
  try {
    const created = gratitudeService.createGratitude({
      usuarioId: req.auth.sub,
      respuesta: req.body?.respuesta,
      fecha: req.body?.fecha,
    });
    return res.status(201).json({ data: created });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/gratitudes/me', requireAuth(authService), (req, res) => {
  try {
    return res.json({ data: gratitudeService.listGratitudesByUser(req.auth.sub) });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/burnout-signals', (_req, res) => {
  res.json({ data: burnoutSignalsService.listSignals() });
});

app.get('/api/v1/burnout-signals/:id', (req, res) => {
  try {
    return res.json({ data: burnoutSignalsService.getSignal(req.params.id) });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.post('/api/v1/burnout-signals/evaluate', (req, res) => {
  try {
    return res.json({
      data: burnoutSignalsService.evaluateRecognition(req.body?.selectedIds),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/professional-resources', (req, res) => {
  try {
    return res.json({
      data: {
        regions: professionalResourcesService.listRegions(),
        resources: professionalResourcesService.listResources({
          region: req.query.region,
          modalidad: req.query.modality,
          coste: req.query.cost,
        }),
      },
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/professional-resources/:id', (req, res) => {
  try {
    return res.json({ data: professionalResourcesService.getResource(req.params.id) });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/achievements/me', requireAuth(authService), async (req, res) => {
  try {
    return res.json({
      data: await achievementsService.getAchievements(req.auth.sub, {
        now: req.query.now,
      }),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/achievements/ritual-completions', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: achievementsService.recordRitualCompletion(req.auth.sub, {
        ritualId: req.body?.ritualId,
        completedAt: req.body?.completedAt,
      }),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circles/:id/diary', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: sharedDiaryService.listEntries(req.params.id, req.auth.sub),
    });
  } catch (error) {
    const status = error.message.includes('miembro activo') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.post('/api/v1/circles/:id/diary', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: sharedDiaryService.createEntry(
        req.params.id,
        req.auth.sub,
        req.body?.contenido
      ),
    });
  } catch (error) {
    const status = error.message.includes('miembro activo') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.post('/api/v1/circles/:circleId/diary/:entryId/support', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: sharedDiaryService.addSupport(
        req.params.circleId,
        req.params.entryId,
        req.auth.sub,
        req.body?.contenido
      ),
    });
  } catch (error) {
    const status = error.message.includes('miembro activo') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.post('/api/v1/circles/:id/rapid-support', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: rapidSupportService.createRequest(
        req.params.id,
        req.auth.sub,
        { note: req.body?.note ?? req.body?.nota }
      ),
    });
  } catch (error) {
    const status = error.message.includes('miembro activo') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.get('/api/v1/rapid-support/me', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: rapidSupportService.getRequestsForUser(req.auth.sub),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/rapid-support/:id/respond', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: rapidSupportService.respondToRequest(req.params.id, req.auth.sub),
    });
  } catch (error) {
    const status =
      error.message.includes('no está dirigida') ||
      error.message.includes('Solicitud de apoyo no encontrada')
        ? 404
        : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.get('/api/v1/public-stories', (_req, res) => {
  res.json({
    data: {
      categories: publicStoriesService.listCategories(),
      stories: publicStoriesService.listStories({
        category: _req.query.category,
        search: _req.query.search,
      }),
    },
  });
});

app.get('/api/v1/public-stories/:id', (req, res) => {
  try {
    return res.json({ data: publicStoriesService.getStory(req.params.id) });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/weekly-question', (req, res) => {
  try {
    const reference = req.query.now;
    const question = weeklyQuestionService.getCurrentQuestion(
      reference ? new Date(reference) : new Date()
    );
    return res.json({
      data: {
        question,
        answers: weeklyQuestionService.listAnswers(
          reference ? new Date(reference) : new Date()
        ),
      },
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/weekly-question/answers', requireAuth(authService), (req, res) => {
  try {
    const answer = weeklyQuestionService.addAnswer({
      contenido: req.body?.contenido,
    });
    return res.status(201).json({ data: answer });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/resource-library', (_req, res) => {
  res.json({
    data: {
      categories: resourceLibraryService.listCategories(),
      resources: resourceLibraryService.listResources({
        category: _req.query.category,
        type: _req.query.type,
        search: _req.query.search,
        includeInactive: false,
      }),
    },
  });
});

app.get('/api/v1/resource-library/:id', (req, res) => {
  try {
    return res.json({ data: resourceLibraryService.getResource(req.params.id) });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.post('/api/v1/resource-library', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    return res.status(201).json({
      data: resourceLibraryService.createResource(req.body || {}),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.patch('/api/v1/resource-library/:id', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    return res.json({
      data: resourceLibraryService.updateResource(req.params.id, req.body || {}),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/resource-library/:id', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    return res.json({
      data: resourceLibraryService.deleteResource(req.params.id),
    });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/daily-tip', (req, res) => {
  try {
    return res.json({
      data: dailyTipService.getDailyTip(
        req.query.now ? new Date(req.query.now) : new Date()
      ),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/daily-tip', requireAuth(authService), (req, res) => {
  if (req.auth.rol !== 'admin' && req.auth.rol !== 'facilitador') {
    return res.status(403).json({
      error: 'Solo administradores y facilitadores pueden aportar consejos',
    });
  }
  try {
    return res.status(201).json({
      data: dailyTipService.createTip({
        titulo: req.body?.titulo,
        consejo: req.body?.consejo,
        categoria: req.body?.categoria,
        fuente: req.auth.rol,
      }),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/mentoring/requests', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: mentoringService.createRequest({
        caregiverId: req.auth.sub,
        facilitatorId: req.body?.facilitatorId,
        topic: req.body?.topic,
        preferredAt: req.body?.preferredAt,
        durationMinutes: req.body?.durationMinutes,
      }),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/mentoring/requests/me', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: mentoringService.listRequests(req.auth.sub, req.auth.rol),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/mentoring/requests/:id/confirm', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: mentoringService.confirmRequest(
        req.params.id,
        req.auth.sub,
        req.auth.rol,
        req.body?.scheduledAt
      ),
    });
  } catch (error) {
    const status =
      error.message.includes('no encontrado') || error.message.includes('asignado')
        ? 403
        : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.post('/api/v1/mentoring/requests/:id/cancel', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: mentoringService.cancelRequest(req.params.id, req.auth.sub, req.auth.rol),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/mentoring/requests/:id/complete', requireAuth(authService), (req, res) => {
  if (req.auth.rol !== 'admin' && req.auth.rol !== 'facilitador') {
    return res.status(403).json({ error: 'Solo facilitadores o administradores pueden completar citas' });
  }
  try {
    return res.json({
      data: mentoringService.completeRequest(req.params.id, req.auth.sub, req.auth.rol),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/newsletter/subscription', requireAuth(authService), (req, res) => {
  return res.json({
    data: newsletterService.getSubscription(req.auth.sub),
  });
});

app.post('/api/v1/newsletter/subscribe', requireAuth(authService), async (req, res) => {
  try {
    return res.status(201).json({
      data: await newsletterService.subscribe(req.auth.sub),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/newsletter/unsubscribe', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: newsletterService.unsubscribe(req.auth.sub),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/newsletter/preview', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: newsletterService.previewNewsletter(
        req.auth.sub,
        req.query.now ? new Date(req.query.now) : new Date()
      ),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/newsletter/send', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    return res.json({
      data: newsletterService.sendWeeklyNewsletter(
        req.query.now ? new Date(req.query.now) : new Date()
      ),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/web-push/subscription', requireAuth(authService), (req, res) => {
  return res.json({
    data: webPushService.getSubscription(req.auth.sub),
  });
});

app.post('/api/v1/web-push/subscribe', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: webPushService.subscribe(req.auth.sub, req.body),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/web-push/unsubscribe', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: webPushService.unsubscribe(req.auth.sub),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/web-push/test', requireAuth(authService), (req, res) => {
  try {
    const payload = webPushService.buildReminder(
      req.body?.category || 'check-in',
      req.body || {}
    );
    return res.status(201).json({
      data: webPushService.notify(req.auth.sub, payload),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/web-push/reminders/:type', requireAuth(authService), (req, res) => {
  try {
    const payload = webPushService.buildReminder(req.params.type, req.body || {});
    return res.status(201).json({
      data: webPushService.notify(req.auth.sub, payload),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/web-push/notifications/me', requireAuth(authService), (req, res) => {
  return res.json({
    data: webPushService.listNotifications(req.auth.sub),
  });
});

app.get('/api/v1/notification-preferences/me', requireAuth(authService), (req, res) => {
  return res.json({
    data: notificationPreferencesService.getPreferences(req.auth.sub),
  });
});

app.put('/api/v1/notification-preferences/me', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: notificationPreferencesService.updatePreferences(req.auth.sub, req.body || {}),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/email-notifications', requireAuth(authService), requireAdmin, (_req, res) => {
  res.json({ data: emailNotificationService.listDeliveries() });
});

app.get('/api/v1/do-not-disturb/me', requireAuth(authService), (req, res) => {
  try {
    const settings = doNotDisturbService.getSettings(req.auth.sub);
    return res.json({
      data: {
        ...settings,
        mutedNow: doNotDisturbService.isMuted(req.auth.sub),
      },
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.put('/api/v1/do-not-disturb/me', requireAuth(authService), (req, res) => {
  try {
    const settings = doNotDisturbService.updateSettings(req.auth.sub, req.body || {});
    return res.json({
      data: {
        ...settings,
        mutedNow: doNotDisturbService.isMuted(req.auth.sub),
      },
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/nudges/me', requireAuth(authService), (req, res) => {
  try {
    const nudge = empathicNudgesService.getNudge(req.auth.sub, {
      now: req.query.now,
    });
    return res.json({ data: nudge });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/nudges/:id/dismiss', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: empathicNudgesService.dismissNudge(
        req.auth.sub,
        req.params.id,
        req.query.now ? new Date(req.query.now) : new Date()
      ),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circles/:id/weekly-summary', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: weeklySummaryService.getSummary(req.params.id, req.auth.sub, {
        role: req.auth.rol,
        now: req.query.now,
      }),
    });
  } catch (error) {
    const status = error.message.includes('miembro activo') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.post('/api/v1/circles/:id/weekly-summary/generate', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: weeklySummaryService.generateAndStore(req.params.id, req.auth.sub, {
        role: req.auth.rol,
        now: req.query.now,
      }),
    });
  } catch (error) {
    const status = error.message.includes('miembro activo') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.get('/api/v1/circles/:id/weekly-summary/history', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: weeklySummaryService.listHistory(req.params.id, req.auth.sub),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.patch('/api/v1/users/me/profile', requireAuth(authService), async (req, res) => {
  try {
    const profile = await userService.updateUserProfile(req.auth.sub, req.body || {});
    return res.json({ data: profile });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/users', async (_req, res) => {
  try {
    res.json({ data: await userService.listUsers() });
  } catch (error) {
    console.error('Failed to list users:', error);
    res.status(503).json({ error: 'No se pudieron cargar los usuarios' });
  }
});

app.post('/api/v1/caregiver-profiles', (req, res) => {
  try {
    const created = caregiverProfileService.createProfile(req.body || {});
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/caregiver-profiles', (_req, res) => {
  res.json({ data: caregiverProfileService.listProfiles() });
});

app.get('/api/v1/caregiver-profiles/:id', (req, res) => {
  try {
    const profile = caregiverProfileService.getProfile(req.params.id);
    res.json({ data: profile });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/caregiver-profiles/:id', (req, res) => {
  try {
    const updated = caregiverProfileService.updateProfile(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/caregiver-profiles/:id', (req, res) => {
  try {
    const deleted = caregiverProfileService.deleteProfile(req.params.id);
    res.json({ data: deleted });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.post('/api/v1/circles', (req, res) => {
  try {
    const created = circleService.createCircle(req.body || {});
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circles', (_req, res) => {
  res.json({ data: circleService.listCircles() });
});

app.get('/api/v1/circles/:id', (req, res) => {
  try {
    const circle = circleService.getCircle(req.params.id);
    res.json({ data: circle });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/circles/:id/facilitator-match', (req, res) => {
  try {
    const circle = circleService.getCircle(req.params.id);
    const members = circleMemberService.listMembers().filter((member) => member.circleId === req.params.id);
    const result = facilitatorService.matchFacilitatorForCircle(circle, facilitatorService.listFacilitators(), members);
    res.json({ data: result });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/circles/:id/facilitator-match', (req, res) => {
  try {
    const circle = circleService.getCircle(req.params.id);
    const members = req.body?.members ?? req.body?.miembros ?? circleMemberService.listMembers().filter((member) => member.circleId === req.params.id);
    const result = facilitatorService.matchFacilitatorForCircle(circle, req.body?.facilitators ?? facilitatorService.listFacilitators(), members);
    res.json({ data: result });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.patch('/api/v1/circles/:id', (req, res) => {
  try {
    const updated = circleService.updateCircle(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/circles/:id', (req, res) => {
  try {
    const deleted = circleService.deleteCircle(req.params.id);
    res.json({ data: deleted });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/sessions', requireAuth(authService), (req, res) => {
  const activeMemberships = circleMemberService
    .listMembers()
    .filter((member) => member.usuarioId === req.auth.sub && member.estado === 'activo');
  const allowedCircleIds = new Set(activeMemberships.map((member) => member.circleId));
  const sessions =
    req.auth.rol === 'admin'
      ? sessionService.listSessions()
      : sessionService.listSessions().filter((session) => allowedCircleIds.has(session.circleId));

  res.json({ data: sessions });
});

app.get('/api/v1/sessions/:id', requireAuth(authService), (req, res) => {
  try {
    const session = sessionService.getSession(req.params.id);
    const isCircleMember = circleMemberService
      .listMembers()
      .some(
        (member) =>
          member.circleId === session.circleId &&
          member.usuarioId === req.auth.sub &&
          member.estado === 'activo'
      );

    if (req.auth.rol !== 'admin' && !isCircleMember) {
      return res.status(403).json({ error: 'No tienes acceso a esta sesión' });
    }

    return res.json({ data: session });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/sessions/:id', requireAuth(authService), (req, res) => {
  try {
    const current = sessionService.getSession(req.params.id);
    const isCircleMember = circleMemberService
      .listMembers()
      .some(
        (member) =>
          member.circleId === current.circleId &&
          member.usuarioId === req.auth.sub &&
          member.estado === 'activo'
      );

    if (req.auth.rol !== 'admin' && !isCircleMember) {
      return res.status(403).json({ error: 'No tienes permisos para actualizar esta sesión' });
    }

    const updated = sessionService.updateSession(req.params.id, req.body || {});
    return res.json({ data: updated });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/sessions/:id', requireAuth(authService), (req, res) => {
  try {
    const current = sessionService.getSession(req.params.id);
    const isCircleMember = circleMemberService
      .listMembers()
      .some(
        (member) =>
          member.circleId === current.circleId &&
          member.usuarioId === req.auth.sub &&
          member.estado === 'activo'
      );

    if (req.auth.rol !== 'admin' && !isCircleMember) {
      return res.status(403).json({ error: 'No tienes permisos para eliminar esta sesión' });
    }

    const deleted = sessionService.deleteSession(req.params.id);
    return res.json({ data: deleted });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.post('/api/v1/sessions', requireAuth(authService), (req, res) => {
  const circleId = String(req.body?.circleId || '').trim();
  const isCircleMember = circleMemberService
    .listMembers()
    .some(
      (member) =>
        member.circleId === circleId &&
        member.usuarioId === req.auth.sub &&
        member.estado === 'activo'
    );

  if (req.auth.rol !== 'admin' && !isCircleMember) {
    return res.status(403).json({ error: 'Debes ser miembro activo del círculo para agendar sesiones' });
  }

  try {
    const created = sessionService.createSession(req.body || {});
    return res.status(201).json({ data: created });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

function getSessionAccess(session, userId, role) {
  const isCircleMember = circleMemberService.listMembers().some(
    (member) =>
      member.circleId === session.circleId &&
      member.usuarioId === userId &&
      member.estado === 'activo'
  );
  const isAssignedFacilitator = facilitatorService.listFacilitators().some(
    (facilitator) =>
      facilitator.id === session.facilitadorId && facilitator.usuarioId === userId
  );

  return {
    canAttend: role === 'admin' || isCircleMember || isAssignedFacilitator,
    canViewAll: role === 'admin' || isAssignedFacilitator,
  };
}

app.post('/api/v1/sessions/:id/attendance/join', requireAuth(authService), (req, res) => {
  try {
    const session = sessionService.getSession(req.params.id);
    const access = getSessionAccess(session, req.auth.sub, req.auth.rol);
    if (!access.canAttend) {
      return res.status(403).json({ error: 'No tienes acceso a esta sesión' });
    }
    if (session.estado === 'cancelada') {
      return res.status(400).json({ error: 'No se puede registrar asistencia a una sesión cancelada' });
    }

    return res.json({
      data: attendanceService.recordJoin(session.id, req.auth.sub),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/sessions/:id/attendance/leave', requireAuth(authService), (req, res) => {
  try {
    const session = sessionService.getSession(req.params.id);
    const access = getSessionAccess(session, req.auth.sub, req.auth.rol);
    if (!access.canAttend) {
      return res.status(403).json({ error: 'No tienes acceso a esta sesión' });
    }

    return res.json({
      data: attendanceService.recordLeave(session.id, req.auth.sub),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.post(
  '/api/v1/sessions/:id/attendance/participation',
  requireAuth(authService),
  (req, res) => {
    try {
      const session = sessionService.getSession(req.params.id);
      const access = getSessionAccess(session, req.auth.sub, req.auth.rol);
      if (!access.canAttend) {
        return res.status(403).json({ error: 'No tienes acceso a esta sesión' });
      }

      return res.json({
        data: attendanceService.recordParticipation(session.id, req.auth.sub),
      });
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  }
);

app.get('/api/v1/sessions/:id/attendance', requireAuth(authService), (req, res) => {
  try {
    const session = sessionService.getSession(req.params.id);
    const access = getSessionAccess(session, req.auth.sub, req.auth.rol);
    if (!access.canAttend) {
      return res.status(403).json({ error: 'No tienes acceso a esta sesión' });
    }

    const data = access.canViewAll
      ? attendanceService.getSessionAttendance(
          session.id,
          circleMemberService
            .listMembers()
            .filter(
              (member) => member.circleId === session.circleId && member.estado === 'activo'
            )
            .map((member) => member.usuarioId)
        )
      : attendanceService.getUserAttendance(session.id, req.auth.sub);
    return res.json({ data });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/circles/:id/history', requireAuth(authService), (req, res) => {
  try {
    const circleId = req.params.id;
    const isCircleMember = circleMemberService
      .listMembers()
      .some(
        (member) =>
          member.circleId === circleId &&
          member.usuarioId === req.auth.sub &&
          member.estado === 'activo'
      );

    if (req.auth.rol !== 'admin' && !isCircleMember) {
      return res.status(403).json({ error: 'No tienes acceso al historial de este círculo' });
    }

    return res.json({ data: sessionService.getCircleHistory(circleId) });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/messages', (req, res) => {
  try {
    const messages = messageService.listMessages({
      circleId: req.query.circleId,
      usuarioId: req.query.usuarioId,
      replyToId: req.query.replyToId,
      limit: req.query.limit,
    });
    res.json({ data: messages });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/messages', (req, res) => {
  try {
    const created = messageService.createMessage(req.body || {});
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/messages/:id', (req, res) => {
  try {
    const message = messageService.getMessage(req.params.id);
    res.json({ data: message });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/messages/:id', (req, res) => {
  try {
    const updated = messageService.updateMessage(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/messages/:id', (req, res) => {
  try {
    const deleted = messageService.deleteMessage(req.params.id);
    res.json({ data: deleted });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/circle-messages', (req, res) => {
  try {
    const messages = messageService.listMessages({
      circleId: req.query.circleId,
      usuarioId: req.query.usuarioId,
      replyToId: req.query.replyToId,
      limit: req.query.limit,
    });
    res.json({ data: messages });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/circle-messages', (req, res) => {
  try {
    const created = messageService.createMessage(req.body || {});
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circle-messages/:id', (req, res) => {
  try {
    const message = messageService.getMessage(req.params.id);
    res.json({ data: message });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/circle-messages/:id', (req, res) => {
  try {
    const updated = messageService.updateMessage(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/circle-messages/:id', (req, res) => {
  try {
    const deleted = messageService.deleteMessage(req.params.id);
    res.json({ data: deleted });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/circles/:id/messages', (req, res) => {
  try {
    const messages = messageService.listMessages({
      circleId: req.params.id,
      usuarioId: req.query.usuarioId,
      replyToId: req.query.replyToId,
      limit: req.query.limit,
    });
    res.json({ data: messages });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/circles/:id/messages', (req, res) => {
  try {
    const created = messageService.createMessage({
      ...(req.body || {}),
      circleId: req.params.id,
    });
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circles/:id/messages/:messageId', (req, res) => {
  try {
    const message = messageService.getMessage(req.params.messageId);
    if (message.circleId !== req.params.id) {
      return res.status(404).json({ error: 'Mensaje no encontrado en este círculo' });
    }
    return res.json({ data: message });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/circles/:id/messages/:messageId', (req, res) => {
  try {
    const current = messageService.getMessage(req.params.messageId);
    if (current.circleId !== req.params.id) {
      return res.status(404).json({ error: 'Mensaje no encontrado en este círculo' });
    }
    const updated = messageService.updateMessage(req.params.messageId, req.body || {});
    return res.json({ data: updated });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/circles/:id/messages/:messageId', (req, res) => {
  try {
    const current = messageService.getMessage(req.params.messageId);
    if (current.circleId !== req.params.id) {
      return res.status(404).json({ error: 'Mensaje no encontrado en este círculo' });
    }
    const deleted = messageService.deleteMessage(req.params.messageId);
    return res.json({ data: deleted });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.post('/api/v1/circle-members', (req, res) => {
  try {
    const created = circleMemberService.createMember(req.body || {});
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circle-members', (_req, res) => {
  res.json({ data: circleMemberService.listMembers() });
});

app.get('/api/v1/circle-members/:id', (req, res) => {
  try {
    const member = circleMemberService.getMember(req.params.id);
    res.json({ data: member });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/circle-members/:id', (req, res) => {
  try {
    const updated = circleMemberService.updateMember(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/circle-members/:id', (req, res) => {
  try {
    const deleted = circleMemberService.deleteMember(req.params.id);
    res.json({ data: deleted });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.post('/api/v1/facilitators', (req, res) => {
  try {
    const created = facilitatorService.createFacilitator(req.body || {});
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/facilitators', (_req, res) => {
  res.json({ data: facilitatorService.listFacilitators() });
});

app.post('/api/v1/facilitators/match', (req, res) => {
  try {
    const circle = req.body?.circle || req.body?.payload || req.body || {};
    const facilitators = req.body?.facilitators ?? req.body?.candidatos ?? facilitatorService.listFacilitators();
    const result = facilitatorService.matchFacilitatorForCircle(circle, facilitators);
    res.json({ data: result });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/facilitators/:id/match', (req, res) => {
  try {
    const facilitator = facilitatorService.getFacilitator(req.params.id);
    const circle = req.body?.circle || req.body || {};
    const members = req.body?.members ?? req.body?.miembros ?? [];
    const result = facilitatorService.scoreFacilitatorForCircle(facilitator, circle, members);
    res.json({ data: { facilitator, ...result } });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/facilitators/:id', (req, res) => {
  try {
    const facilitator = facilitatorService.getFacilitator(req.params.id);
    res.json({ data: facilitator });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/facilitators/:id', (req, res) => {
  try {
    const updated = facilitatorService.updateFacilitator(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/facilitators/:id', (req, res) => {
  try {
    const deleted = facilitatorService.deleteFacilitator(req.params.id);
    res.json({ data: deleted });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/facilitator/dashboard', requireAuth(authService), (req, res) => {
  try {
    const dashboard = facilitatorDashboardService.getDashboard(req.auth.sub, {
      now: req.query.now,
    });
    return res.json({ data: dashboard });
  } catch (error) {
    const status = error.message.includes('facilitador') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.get('/api/v1/facilitator/supervisions', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: facilitatorSupervisionService.listSessions(req.auth.sub),
    });
  } catch (error) {
    const status = error.message.includes('facilitador') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.post('/api/v1/facilitator/supervisions', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: facilitatorSupervisionService.createSession({
        creatorId: req.auth.sub,
        titulo: req.body?.titulo,
        fecha: req.body?.fecha,
        duracionMinutos: req.body?.duracionMinutos,
        participantes: req.body?.participantes,
      }),
    });
  } catch (error) {
    const status = error.message.includes('facilitador') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.patch(
  '/api/v1/facilitator/supervisions/:id/state',
  requireAuth(authService),
  (req, res) => {
    try {
      return res.json({
        data: facilitatorSupervisionService.updateState(
          req.params.id,
          req.auth.sub,
          req.body?.state
        ),
      });
    } catch (error) {
      const status =
        error.message.includes('creó') ||
        error.message.includes('acceso')
          ? 403
          : 400;
      return res.status(status).json({ error: error.message });
    }
  }
);

app.post('/api/v1/facilitator-ratings', requireAuth(authService), (req, res) => {
  try {
    return res.status(201).json({
      data: facilitatorRatingService.createRating({
        facilitatorId: req.body?.facilitatorId,
        sessionId: req.body?.sessionId,
        reviewerId: req.auth.sub,
        score: req.body?.score,
        comment: req.body?.comment,
      }),
    });
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/facilitators/:id/ratings', (req, res) => {
  try {
    return res.json({
      data: {
        ratings: facilitatorRatingService.listRatings(req.params.id),
        summary: facilitatorRatingService.getSummary(req.params.id),
      },
    });
  } catch (error) {
    return res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/facilitator/training/modules', requireAuth(authService), (req, res) => {
  try {
    return res.json({
      data: {
        modules: facilitatorTrainingService.getModules(req.auth.sub),
        progress: facilitatorTrainingService.getProgress(req.auth.sub),
      },
    });
  } catch (error) {
    const status = error.message.includes('facilitador') ? 403 : 400;
    return res.status(status).json({ error: error.message });
  }
});

app.post(
  '/api/v1/facilitator/training/modules/:moduleId/complete',
  requireAuth(authService),
  (req, res) => {
    try {
      return res.status(201).json({
        data: facilitatorTrainingService.completeModule(
          req.auth.sub,
          req.params.moduleId
        ),
      });
    } catch (error) {
      const status = error.message.includes('facilitador') ? 403 : 400;
      return res.status(status).json({ error: error.message });
    }
  }
);

app.get('/api/v1/impact-report', requireAuth(authService), requireAdmin, async (req, res) => {
  try {
    return res.json({
      data: await impactReportService.getReport({
        now: req.query.now,
      }),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.get('/api/v1/admin/dashboard', (_req, res) => {
  try {
    const dashboard = adminDashboardService.getDashboard();
    res.json({ data: dashboard });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/v1/session-themes', (_req, res) => {
  try {
    res.json({ data: sessionThemeService.listThemes({ includeInactive: true }) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/session-themes', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    const created = sessionThemeService.createTheme(req.body || {});
    res.status(201).json({ data: created });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.patch('/api/v1/session-themes/:id', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    const updated = sessionThemeService.updateTheme(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/session-themes/:id', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    const deleted = sessionThemeService.deleteTheme(req.params.id);
    res.json({ data: deleted });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/admin/alerts/abandonment', requireAuth(authService), requireAdmin, (_req, res) => {
  try {
    res.json({ data: abandonmentAlertService.getAbandonmentAlerts() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/v1/admin/alerts/risk', requireAuth(authService), requireAdmin, (_req, res) => {
  try {
    res.json({ data: riskAlertService.getRiskAlerts() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/v1/matching/generate-circles', (req, res) => {
  try {
    const { candidates = [], config = {} } = req.body || {};

    if (!Array.isArray(candidates) || candidates.length === 0) {
      return res.status(400).json({
        error: 'Se requiere un array de cuidadores candidatos (candidates)',
      });
    }

    const result = generateCircles(candidates, config);

    res.status(201).json({
      data: result,
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/matching/create-circles', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    const result = circleWorkflowService.createCirclesFromMatching(req.body?.candidates, {
      config: req.body?.config,
      circle: req.body?.circle,
    });

    res.status(201).json({ data: result });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Waiting Queue endpoints
app.post('/api/v1/waiting-queue', (req, res) => {
  try {
    const entry = waitingQueueService.addToQueue(req.body || {});
    res.status(201).json({ data: entry });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/waiting-queue', (req, res) => {
  try {
    const options = {
      status: req.query.status,
      sortBy: req.query.sortBy || 'urgencia',
      order: req.query.order || 'desc',
    };
    const entries = waitingQueueService.listQueue(options);
    res.json({ data: entries });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/waiting-queue/stats', (_req, res) => {
  try {
    const stats = waitingQueueService.getQueueStats();
    res.json({ data: stats });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/waiting-queue/:id', (req, res) => {
  try {
    const entry = waitingQueueService.getQueueEntry(req.params.id);
    res.json({ data: entry });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/waiting-queue/:id', (req, res) => {
  try {
    const updated = waitingQueueService.updateQueueEntry(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.delete('/api/v1/waiting-queue/:id', (req, res) => {
  try {
    const removed = waitingQueueService.removeFromQueue(req.params.id);
    res.json({ data: removed });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.post('/api/v1/waiting-queue/process', requireAuth(authService), requireAdmin, (req, res) => {
  try {
    const { config = {} } = req.body || {};

    const nextLimit = req.body?.limit || 12;
    const candidates = waitingQueueService.getNextCandidatesForMatching(nextLimit);

    if (candidates.length < (config.minSize || 6)) {
      return res.json({
        data: {
          message: 'No hay suficientes candidatos para generar círculos',
          candidatesCount: candidates.length,
          requiredCount: config.minSize || 6,
          circlesGenerated: 0,
          circles: [],
          processed: [],
        },
      });
    }

    const workflowResult = circleWorkflowService.createCirclesFromMatching(
      candidates.map((candidate) => ({
        ...candidate.perfilCuidador,
        id: candidate.cuidadorId,
        usuarioId: candidate.cuidadorId,
        urgencia: candidate.urgencia,
      })),
      {
        config,
        queueEntryIds: Object.fromEntries(
          candidates.map((candidate) => [candidate.cuidadorId, candidate.id])
        ),
      }
    );

    const processedIds = workflowResult.circles
      .flatMap((circle) => circle.members)
      .map(
        (member) => candidates.find((candidate) => candidate.cuidadorId === member.usuarioId)?.id
      )
      .filter(Boolean);

    if (processedIds.length > 0) {
      waitingQueueService.markAsOffered(processedIds);
    }

    res.status(201).json({
      data: {
        circlesGenerated: workflowResult.circles.length,
        circles: workflowResult.circles,
        processedCount: processedIds.length,
        waitlistCount: workflowResult.waitlist.length,
        waitlist: workflowResult.waitlist,
        metrics: workflowResult.metrics,
      },
    });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circle-suggestions', (req, res) => {
  try {
    const suggestions = circleSuggestionService.listSuggestions({
      cuidadorId: req.query.cuidadorId,
      estado: req.query.estado,
      tipo: req.query.tipo,
      sortBy: req.query.sortBy || 'score',
    });
    res.json({ data: suggestions });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circle-suggestions/:id', (req, res) => {
  try {
    const suggestion = circleSuggestionService.getSuggestion(req.params.id);
    res.json({ data: suggestion });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/circle-invitations', requireAuth(authService), (req, res) => {
  try {
    const invitations = circleWorkflowService.listInvitationsForCaregiver(req.auth.sub);
    res.json({ data: invitations });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/circle-invitations/:memberId/respond', requireAuth(authService), (req, res) => {
  try {
    const result = circleWorkflowService.respondToInvitation(
      req.params.memberId,
      req.auth.sub,
      req.body?.response
    );
    res.json({ data: result });
  } catch (error) {
    const status = error.message === 'La invitación no pertenece a este usuario' ? 403 : 400;
    res.status(status).json({ error: error.message });
  }
});

app.patch('/api/v1/circle-suggestions/:id', (req, res) => {
  try {
    const updated = circleSuggestionService.updateSuggestion(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/circle-change-requests', (req, res) => {
  try {
    const request = circleChangeService.createRequest(req.body || {});
    res.status(201).json({ data: request });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/circle-changes', (req, res) => {
  try {
    const request = circleChangeService.createRequest(req.body || {});
    res.status(201).json({ data: request });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circle-change-requests', (req, res) => {
  try {
    const requests = circleChangeService.listRequests({
      cuidadorId: req.query.cuidadorId,
      estado: req.query.estado,
      currentCircleId: req.query.currentCircleId,
      sortBy: req.query.sortBy || 'createdAt',
    });
    res.json({ data: requests });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circle-changes', (req, res) => {
  const nextReq = { ...req, query: req.query };
  try {
    const requests = circleChangeService.listRequests({
      cuidadorId: nextReq.query.cuidadorId,
      estado: nextReq.query.estado,
      currentCircleId: nextReq.query.currentCircleId,
      sortBy: nextReq.query.sortBy || 'createdAt',
    });
    res.json({ data: requests });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/api/v1/circle-change-requests/:id', (req, res) => {
  try {
    const request = circleChangeService.getRequest(req.params.id);
    res.json({ data: request });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.get('/api/v1/circle-changes/:id', (req, res) => {
  try {
    const request = circleChangeService.getRequest(req.params.id);
    res.json({ data: request });
  } catch (error) {
    res.status(404).json({ error: error.message });
  }
});

app.patch('/api/v1/circle-change-requests/:id', (req, res) => {
  try {
    const updated = circleChangeService.updateRequest(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.patch('/api/v1/circle-changes/:id', (req, res) => {
  try {
    const updated = circleChangeService.updateRequest(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/circle-change-requests/:id/approve', (req, res) => {
  try {
    const updated = circleChangeService.approveRequest(req.params.id, req.body || {});
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.post('/api/v1/circle-change-requests/:id/reject', (req, res) => {
  try {
    const updated = circleChangeService.rejectRequest(req.params.id, req.body?.reason || req.body?.motivo);
    res.json({ data: updated });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

async function startServer() {
  if (prisma) await prisma.$connect();
  app.listen(port, () => {
    console.log(`API listening on http://localhost:${port}`);
  });
}

startServer().catch(async (error) => {
  console.error('API startup failed:', error);
  if (prisma) {
    try {
      await prisma.$disconnect();
    } catch (disconnectError) {
      console.error('Prisma disconnect failed:', disconnectError);
    }
  }
  process.exitCode = 1;
});
