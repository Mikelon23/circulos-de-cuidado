import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import JitsiRoom from './jitsi-room.jsx';
import BreathingRitual from './breathing-ritual.jsx';
import { buildJitsiRoomName } from './jitsi-room-utils.js';
import {
  buildCheckInHistoryChart,
  calculateCheckInAverage,
  CHECK_IN_HISTORY_FILTERS,
  DAILY_CHECK_IN_QUESTION,
  GRATITUDE_PROMPT,
  getMoodOption,
  normalizeDailyCheckInInput,
  normalizeGratitudeInput,
} from './daily-check-in-utils.js';
import {
  BURNOUT_SIGNAL_QUESTION,
  BURNOUT_SIGNALS,
  evaluateBurnoutRecognition,
} from './burnout-signals-utils.js';
import {
  PROFESSIONAL_RESOURCE_REGIONS,
  normalizeProfessionalResourceFilters,
  filterProfessionalResources,
} from './professional-resources-utils.js';
import { calculateBadgePercentage } from './achievements-utils.js';
import { filterPublicStories } from './public-stories-utils.js';
import {
  formatWeeklyQuestionDate,
  normalizeWeeklyAnswer,
} from './weekly-question-utils.js';
import { filterResourceLibrary } from './resource-library-utils.js';
import {
  getTipDayKey,
  normalizeDailyTipInput,
} from './daily-tip-utils.js';
import {
  normalizeMentoringInput,
  buildMentoringRoomUrl,
} from './mentoring-utils.js';
import {
  formatNewsletterDateRange,
  normalizeNewsletterPreview,
} from './newsletter-utils.js';
import { isWebPushSupported } from './web-push-utils.js';
import { isDoNotDisturbActive } from './do-not-disturb-utils.js';
import { normalizeEmailRecipient } from './email-notifications-utils.js';
import { buildEmpathicNudge } from './empathic-nudges-utils.js';
import { formatWeeklySummary } from './weekly-summary-utils.js';
import {
  formatFacilitatorSessionDate,
  filterFacilitatorAlerts,
} from './facilitator-dashboard-utils.js';
import { calculateTrainingProgress } from './facilitator-training-utils.js';
import { normalizeSupervisionInput, buildSupervisionRoomUrl } from './facilitator-supervision-utils.js';
import { normalizeFacilitatorRatingInput } from './facilitator-rating-utils.js';
import {
  formatImpactPercentage,
  formatImpactAverage,
} from './impact-report-utils.js';

const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function startOAuth(provider) {
  window.location.assign(`${apiUrl}/api/v1/auth/${provider}`);
}

async function requestPasswordReset(email) {
  const response = await fetch(`${apiUrl}/api/v1/users/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || 'No se pudo solicitar la recuperación');
  }
  return body.data;
}

async function resetPassword(token, password, passwordConfirmation) {
  const response = await fetch(`${apiUrl}/api/v1/users/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password, passwordConfirmation }),
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || 'No se pudo cambiar la contraseña');
  }
  return body.data;
}

async function fetchAdminDashboard() {
  const response = await fetch(`${apiUrl}/api/v1/admin/dashboard`);
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || 'No se pudo cargar el panel de administración');
  }
  return body.data;
}

async function authenticatedRequest(path, accessToken, options = {}) {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${accessToken}`,
      ...options.headers,
    },
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error || 'No se pudo completar la solicitud.');
  }
  return body.data;
}

async function fetchCircleInvitations(accessToken) {
  return authenticatedRequest('/api/v1/circle-invitations', accessToken);
}

async function fetchCheckInHistory(accessToken, period = 'month') {
  return authenticatedRequest(`/api/v1/check-ins/me?period=${encodeURIComponent(period)}`, accessToken);
}

async function fetchWellbeingDashboard(accessToken, period = 'month') {
  return authenticatedRequest(
    `/api/v1/wellbeing/dashboard?period=${encodeURIComponent(period)}`,
    accessToken
  );
}

function appendLocalCheckIn(checkIn) {
  const savedHistory = JSON.parse(localStorage.getItem('dailyCheckIns') || '[]');
  const history = Array.isArray(savedHistory) ? savedHistory : [];
  const nextHistory = [
    ...history.filter((item) => item.id !== checkIn.id),
    checkIn,
  ].slice(-100);
  localStorage.setItem('dailyCheckIns', JSON.stringify(nextHistory));
  localStorage.setItem('dailyCheckIn', JSON.stringify(checkIn));
  return nextHistory;
}

function DailyCheckInWidget({ currentUser }) {
  const [moodScore, setMoodScore] = useState(7);
  const [note, setNote] = useState('');
  const [gratitude, setGratitude] = useState('');
  const [gratitudeSaved, setGratitudeSaved] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [riskAlert, setRiskAlert] = useState(null);

  useEffect(() => {
    if (!window.localStorage) {
      return;
    }

    try {
      setGratitude(localStorage.getItem('dailyGratitude') || '');
      const savedHistory = JSON.parse(localStorage.getItem('dailyCheckIns') || '[]');
      const saved = Array.isArray(savedHistory) && savedHistory.length
        ? savedHistory[savedHistory.length - 1]
        : JSON.parse(localStorage.getItem('dailyCheckIn') || 'null');
      if (saved && Number.isInteger(Number(saved.escala))) {
        setMoodScore(Number(saved.escala));
        setNote(saved.nota || '');
      }
    } catch {
      localStorage.removeItem('dailyCheckIn');
    }
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    setGratitudeSaved(false);
    setIsSaving(true);

    try {
      const mood = getMoodOption(moodScore);
      const gratitudeResponse = normalizeGratitudeInput(gratitude);
      const normalizedInput = normalizeDailyCheckInInput({
        escala: moodScore,
        nota: note,
        emoji: mood.emoji,
      });

      const payload = {
        ...normalizedInput,
        usuarioId: currentUser?.id ?? 'local-user',
      };

      if (currentUser) {
        const accessToken = localStorage.getItem('accessToken');
        const created = await authenticatedRequest('/api/v1/check-ins', accessToken, {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        appendLocalCheckIn(created);
        setStatusMessage(`Gracias por cuidar tu bienestar. Registro guardado con ${created.escala}/10.`);
        setRiskAlert(created.riskAlert || null);

        if (gratitudeResponse) {
          try {
            await authenticatedRequest('/api/v1/gratitudes', accessToken, {
              method: 'POST',
              body: JSON.stringify({ respuesta: gratitudeResponse }),
            });
            localStorage.setItem('dailyGratitude', gratitudeResponse);
            setGratitudeSaved(true);
          } catch {
            setErrorMessage('El check-in se guardó, pero no se pudo guardar el momento de gratitud.');
          }
        } else {
          localStorage.removeItem('dailyGratitude');
        }
      } else {
        const stored = {
          ...payload,
          createdAt: new Date().toISOString(),
        };
        appendLocalCheckIn(stored);
        if (gratitudeResponse) {
          localStorage.setItem('dailyGratitude', gratitudeResponse);
          setGratitudeSaved(true);
        } else {
          localStorage.removeItem('dailyGratitude');
        }
        setStatusMessage('Tu check-in se guardó localmente. Inicia sesión para sincronizarlo.');
      }
    } catch (error) {
      const fallback = {
        ...normalizeDailyCheckInInput({
          escala: moodScore,
          nota: note,
          emoji: getMoodOption(moodScore).emoji,
        }),
        usuarioId: currentUser?.id ?? 'local-user',
        createdAt: new Date().toISOString(),
      };

      appendLocalCheckIn(fallback);
      setStatusMessage('No se pudo sincronizar con la API; el registro quedó guardado localmente.');
    } finally {
      setIsSaving(false);
    }
  }

  const selectedMood = getMoodOption(moodScore);

  return (
    <section
      aria-labelledby="daily-checkin-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#fffaf3',
        borderRadius: '16px',
        border: '1px solid #f3d9a8',
      }}
    >
      <h2 id="daily-checkin-title">Check-in diario</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>{DAILY_CHECK_IN_QUESTION}</p>

      <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '1rem' }}>
        <div>
          <div style={{ marginBottom: '0.75rem', fontWeight: 600 }}>
            {selectedMood.emoji} {selectedMood.label}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
            {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setMoodScore(value)}
                aria-pressed={moodScore === value}
                style={{
                  minWidth: '2.5rem',
                  minHeight: '2.5rem',
                  borderRadius: '999px',
                  border: moodScore === value ? '2px solid #4d9a8b' : '1px solid #dfeaf4',
                  background: moodScore === value ? '#edf9f4' : '#fff',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                {value}
              </button>
            ))}
          </div>
        </div>

        <label style={{ display: 'grid', gap: '0.5rem', fontWeight: 600 }}>
          Nota opcional
          <textarea
            aria-label="Nota opcional del check-in diario"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            rows={3}
            placeholder="¿Qué te gustaría llevar contigo hoy?"
            style={{
              padding: '0.75rem',
              border: '1px solid #dfeaf4',
              borderRadius: '10px',
              fontFamily: 'sans-serif',
            }}
          />
        </label>

        <label
          style={{
            display: 'grid',
            gap: '0.5rem',
            fontWeight: 600,
            padding: '0.9rem',
            borderRadius: '12px',
            background: '#fff',
            border: '1px dashed #e6c98a',
          }}
        >
          {GRATITUDE_PROMPT} <span style={{ fontWeight: 400, color: '#72829a' }}>Opcional</span>
          <textarea
            aria-label="Momento de gratitud opcional"
            value={gratitude}
            onChange={(event) => setGratitude(event.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Un abrazo, una charla amable, una taza de té..."
            style={{
              padding: '0.75rem',
              border: '1px solid #dfeaf4',
              borderRadius: '10px',
              fontFamily: 'sans-serif',
            }}
          />
        </label>

        <button type="submit" disabled={isSaving} style={{ justifySelf: 'start' }}>
          {isSaving ? 'Guardando…' : 'Guardar check-in'}
        </button>
      </form>

      {statusMessage && <p role="status">{statusMessage}</p>}
      {gratitudeSaved && (
        <p role="status" style={{ color: '#4d7c64', fontWeight: 600 }}>
          Guardamos ese pequeño momento para recordarlo con cariño.
        </p>
      )}
      {riskAlert && (
        <aside
          role="alert"
          style={{
            marginTop: '1rem',
            padding: '1rem',
            borderRadius: '12px',
            background: '#fff1f1',
            border: '1px solid #efb9b9',
          }}
        >
          <strong>Nota de bienestar</strong>
          <p style={{ marginBottom: '0.5rem' }}>{riskAlert.mensaje}</p>
          <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
            {riskAlert.sugerencias.map((suggestion) => (
              <li key={suggestion}>{suggestion}</li>
            ))}
          </ul>
        </aside>
      )}
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </section>
  );
}

function WellbeingDashboardView({ currentUser, isAuthenticated }) {
  const [period, setPeriod] = useState('month');
  const [dashboard, setDashboard] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setDashboard(null);
      setErrorMessage('');
      return;
    }

    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      setDashboard(null);
      return;
    }

    let active = true;
    fetchWellbeingDashboard(accessToken, period)
      .then((data) => {
        if (active) {
          setDashboard(data);
          setErrorMessage('');
        }
      })
      .catch((error) => {
        if (active) {
          setDashboard(null);
          setErrorMessage(error.message);
        }
      });

    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated, period]);

  const directionLabels = {
    up: 'En aumento',
    down: 'En descenso',
    stable: 'Estable',
  };

  return (
    <section
      aria-labelledby="wellbeing-dashboard-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f8f4ff',
        borderRadius: '16px',
        border: '1px solid #e2d8f7',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h2 id="wellbeing-dashboard-title">Mi bienestar</h2>
          <p style={{ marginTop: 0, color: '#53657a' }}>
            Tu resumen personal como cuidador
          </p>
        </div>
        {isAuthenticated && (
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Período
            <select value={period} onChange={(event) => setPeriod(event.target.value)}>
              {CHECK_IN_HISTORY_FILTERS.map((filter) => (
                <option key={filter.value} value={filter.value}>
                  {filter.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {!isAuthenticated ? (
        <p>Inicia sesión para ver tu tendencia emocional, asistencia y conexiones.</p>
      ) : errorMessage ? (
        <p role="alert">{errorMessage}</p>
      ) : !dashboard ? (
        <p>Cargando tu resumen personal…</p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
            <StatCard
              label="Tendencia emocional"
              value={
                dashboard.emotionalTrend.average === null
                  ? 'Sin datos'
                  : `${directionLabels[dashboard.emotionalTrend.direction]} · ${dashboard.emotionalTrend.average}/10`
              }
              tone="#edf9f0"
            />
            <StatCard
              label="Sesiones asistidas"
              value={dashboard.attendedSessions.total}
              tone="#e7f2ff"
            />
            <StatCard
              label="Conexiones formadas"
              value={dashboard.connections.total}
              tone="#fff5de"
            />
          </div>
          {dashboard.attendedSessions.latest ? (
            <p style={{ color: '#53657a' }}>
              Última sesión asistida: <strong>{dashboard.attendedSessions.latest.titulo}</strong>
            </p>
          ) : (
            <p style={{ color: '#53657a' }}>
              Aún no tienes sesiones registradas como asistidas.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function BurnoutSignalsView() {
  const [selectedIds, setSelectedIds] = useState([]);
  const [expandedIds, setExpandedIds] = useState([]);
  const [signals, setSignals] = useState(BURNOUT_SIGNALS);

  useEffect(() => {
    let active = true;
    fetch(`${apiUrl}/api/v1/burnout-signals`)
      .then((response) => response.json())
      .then((body) => {
        if (active && Array.isArray(body.data)) {
          setSignals(body.data.map((signal) => ({
            id: signal.id,
            title: signal.titulo,
            description: signal.descripcion,
            question: signal.reconocible,
            action: signal.accion,
          })));
        }
      })
      .catch(() => {
        if (active) setSignals(BURNOUT_SIGNALS);
      });
    return () => {
      active = false;
    };
  }, []);

  function toggleSignal(signalId) {
    setSelectedIds((current) =>
      current.includes(signalId)
        ? current.filter((id) => id !== signalId)
        : [...current, signalId]
    );
  }

  function toggleArticle(signalId) {
    setExpandedIds((current) =>
      current.includes(signalId)
        ? current.filter((id) => id !== signalId)
        : [...current, signalId]
    );
  }

  const result = evaluateBurnoutRecognition(selectedIds);

  return (
    <section
      aria-labelledby="burnout-signals-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#fff7ed',
        borderRadius: '16px',
        border: '1px solid #f2d4a7',
      }}
    >
      <h2 id="burnout-signals-title">Señales de alarma</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>{BURNOUT_SIGNAL_QUESTION}</p>
      <div style={{ display: 'grid', gap: '0.75rem' }}>
        {signals.map((signal) => {
          const expanded = expandedIds.includes(signal.id);
          const selected = selectedIds.includes(signal.id);
          return (
            <article
              key={signal.id}
              style={{
                padding: '1rem',
                background: '#fff',
                borderRadius: '12px',
                border: selected ? '2px solid #b36b3e' : '1px solid #eadbbd',
              }}
            >
              <label style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => toggleSignal(signal.id)}
                  style={{ marginTop: '0.25rem' }}
                />
                <span>
                  <strong>{signal.title}</strong>
                  <span style={{ display: 'block', marginTop: '0.25rem', color: '#53657a' }}>
                    {signal.description}
                  </span>
                </span>
              </label>
              <button
                type="button"
                onClick={() => toggleArticle(signal.id)}
                aria-expanded={expanded}
                style={{ marginTop: '0.75rem' }}
              >
                {expanded ? 'Ocultar reflexión' : 'Ver reflexión'}
              </button>
              {expanded && (
                <div style={{ marginTop: '0.75rem', display: 'grid', gap: '0.5rem' }}>
                  <p style={{ margin: 0 }}>{signal.question}</p>
                  <p style={{ margin: 0, color: '#77512f' }}>
                    <strong>Próximo paso:</strong> {signal.action}
                  </p>
                </div>
              )}
            </article>
          );
        })}
      </div>
      <p role="status" style={{ marginBottom: 0, marginTop: '1rem', fontWeight: 600 }}>
        Has reconocido {result.recognizedCount} señal
        {result.recognizedCount === 1 ? '' : 'es'} ({result.level}).
      </p>
      {result.recognizedCount > 0 && (
        <p style={{ color: '#77512f' }}>
          Reconocer estas señales es un primer paso. Prioriza descanso, apoyo y límites realistas.
        </p>
      )}
    </section>
  );
}

function ProfessionalResourcesView() {
  const [region, setRegion] = useState('Todas');
  const [modality, setModality] = useState('todas');
  const [cost, setCost] = useState('');
  const [resources, setResources] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`${apiUrl}/api/v1/professional-resources`)
      .then((response) => response.json())
      .then((body) => {
        if (active && Array.isArray(body.data?.resources)) {
          setResources(body.data.resources);
          setErrorMessage('');
        }
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const normalizedFilters = normalizeProfessionalResourceFilters({
    region,
    modality,
    cost,
  });
  const filteredResources = filterProfessionalResources(resources, normalizedFilters);

  return (
    <section
      aria-labelledby="professional-resources-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f2fbf7',
        borderRadius: '16px',
        border: '1px solid #bfe3d1',
      }}
    >
      <h2 id="professional-resources-title">Derivación a recursos profesionales</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Opciones gratuitas o de bajo costo. Confirma siempre disponibilidad y condiciones.
      </p>

      <div
        style={{
          display: 'flex',
          gap: '1rem',
          flexWrap: 'wrap',
          marginBottom: '1rem',
        }}
      >
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Región
          <select value={region} onChange={(event) => setRegion(event.target.value)}>
            {PROFESSIONAL_RESOURCE_REGIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Modalidad
          <select value={modality} onChange={(event) => setModality(event.target.value)}>
            <option value="todas">Todas</option>
            <option value="presencial">Presencial</option>
            <option value="telefono">Teléfono</option>
            <option value="telefonica">Atención telefónica</option>
          </select>
        </label>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Costo
          <select value={cost} onChange={(event) => setCost(event.target.value)}>
            <option value="">Todos</option>
            <option value="gratuito">Gratuito</option>
            <option value="bajo costo">Bajo costo</option>
          </select>
        </label>
      </div>

      {errorMessage && <p role="alert">{errorMessage}</p>}

      {!filteredResources.length ? (
        <p>No encontramos recursos con estos filtros. Prueba otra región o modalidad.</p>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {filteredResources.map((resource) => (
            <article
              key={resource.id}
              style={{
                padding: '1rem',
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #d5e9df',
              }}
            >
              <h3 style={{ marginTop: 0 }}>{resource.nombre}</h3>
              <p style={{ margin: '0.25rem 0', color: '#53657a' }}>{resource.descripcion}</p>
              <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginTop: '0.75rem' }}>
                <strong>{resource.coste}</strong>
                <span>{resource.region}</span>
                <span>{resource.tipo}</span>
              </div>
              <p style={{ marginBottom: 0 }}>
                <strong>Contacto:</strong> {resource.contacto}
              </p>
              <p style={{ marginBottom: 0, color: '#53657a' }}>{resource.disponibilidad}</p>
            </article>
          ))}
        </div>
      )}

      <p style={{ marginBottom: 0, marginTop: '1rem', color: '#77512f' }}>
        Si existe peligro inmediato para tu seguridad o la de otra persona, contacta a emergencias.
      </p>
    </section>
  );
}

function AchievementsView({ currentUser, isAuthenticated }) {
  const [achievementData, setAchievementData] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setAchievementData(null);
      setErrorMessage('');
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;

    let active = true;
    fetch(`${apiUrl}/api/v1/achievements/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    })
      .then((response) => response.json().then((body) => ({ response, body })))
      .then(({ response, body }) => {
        if (!active) return;
        if (!response.ok) throw new Error(body.error || 'No se pudieron cargar los logros');
        setAchievementData(body.data);
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  return (
    <section
      aria-labelledby="achievements-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#fffbed',
        borderRadius: '16px',
        border: '1px solid #ecdba7',
      }}
    >
      <h2 id="achievements-title">Mis logros</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Reconocemos la constancia y el apoyo que construyes poco a poco.
      </p>
      {!isAuthenticated ? (
        <p>Inicia sesión para ver tus logros.</p>
      ) : errorMessage ? (
        <p role="alert">{errorMessage}</p>
      ) : !achievementData ? (
        <p>Cargando tus insignias…</p>
      ) : (
        <>
          <p style={{ fontWeight: 600 }}>
            {achievementData.earnedCount} de {achievementData.badges.length} logros obtenidos
          </p>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '0.75rem',
            }}
          >
            {achievementData.badges.map((badge) => {
              const percentage = calculateBadgePercentage(badge.progress, badge.target);
              return (
                <article
                  key={badge.id}
                  style={{
                    padding: '1rem',
                    borderRadius: '12px',
                    background: badge.earned ? '#edf9f4' : '#fff',
                    border: badge.earned ? '2px solid #68a78d' : '1px solid #e5ddbd',
                  }}
                >
                  <div style={{ fontSize: '2rem', marginBottom: '0.35rem' }}>
                    {badge.earned ? '🏅' : '○'}
                  </div>
                  <strong>{badge.title}</strong>
                  <p style={{ color: '#53657a', minHeight: '42px' }}>{badge.description}</p>
                  <progress
                    aria-label={`Progreso de ${badge.title}`}
                    value={percentage}
                    max="100"
                    style={{ width: '100%' }}
                  />
                  <p style={{ marginBottom: 0, fontSize: '0.9rem' }}>
                    {badge.progress} / {badge.target}
                  </p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}

function PublicStoriesView() {
  const [stories, setStories] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState('todas');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`${apiUrl}/api/v1/public-stories`)
      .then((response) => response.json())
      .then((body) => {
        if (!active) return;
        setStories(Array.isArray(body.data?.stories) ? body.data.stories : []);
        setCategories(Array.isArray(body.data?.categories) ? body.data.categories : []);
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredStories = filterPublicStories(stories, { category, search });

  return (
    <section
      aria-labelledby="public-stories-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f8f5ff',
        borderRadius: '16px',
        border: '1px solid #dfd6f4',
      }}
    >
      <h2 id="public-stories-title">Experiencias compartidas</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Historias anonimizadas de personas cuidadoras para inspirar y recordar que no estás sola.
      </p>

      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Categoría
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="todas">Todas</option>
            {categories.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600, minWidth: '220px' }}>
          Buscar
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Apoyo, límites, descanso..."
          />
        </label>
      </div>

      {errorMessage && <p role="alert">{errorMessage}</p>}
      {!filteredStories.length ? (
        <p>No encontramos historias con estos filtros.</p>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {filteredStories.map((story) => {
            const expanded = expandedId === story.id;
            return (
              <article
                key={story.id}
                style={{
                  padding: '1rem',
                  background: '#fff',
                  borderRadius: '12px',
                  border: '1px solid #e3dcf2',
                }}
              >
                <p style={{ margin: '0 0 0.25rem', color: '#71608d', fontWeight: 700 }}>
                  {story.categoria} · {story.authorLabel}
                </p>
                <h3 style={{ margin: '0 0 0.35rem' }}>{story.titulo}</h3>
                <p style={{ marginTop: 0, color: '#53657a' }}>{story.resumen}</p>
                {expanded && (
                  <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{story.contenido}</p>
                )}
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? '' : story.id)}
                >
                  {expanded ? 'Ocultar historia' : 'Leer historia'}
                </button>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

function WeeklyQuestionView({ currentUser, isAuthenticated }) {
  const [questionData, setQuestionData] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`${apiUrl}/api/v1/weekly-question`)
      .then((response) => response.json())
      .then((body) => {
        if (active) setQuestionData(body.data);
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function submitAnswer(event) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    if (!isAuthenticated) {
      setErrorMessage('Inicia sesión para compartir tu respuesta.');
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    try {
      const contenido = normalizeWeeklyAnswer(answerText);
      await authenticatedRequest('/api/v1/weekly-question/answers', accessToken, {
        method: 'POST',
        body: JSON.stringify({ contenido }),
      });
      setAnswerText('');
      setStatusMessage('Tu respuesta quedó visible para la comunidad.');
      const response = await fetch(`${apiUrl}/api/v1/weekly-question`);
      const body = await response.json();
      setQuestionData(body.data);
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  return (
    <section
      aria-labelledby="weekly-question-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#eef8f5',
        borderRadius: '16px',
        border: '1px solid #bee3d5',
      }}
    >
      <p style={{ margin: '0 0 0.35rem', color: '#4d806f', fontWeight: 700 }}>
        PREGUNTA DE LA SEMANA
      </p>
      <h2 id="weekly-question-title">
        {questionData?.question?.pregunta || 'Cargando la pregunta de esta semana…'}
      </h2>
      {questionData?.question?.startsAt && (
        <p style={{ color: '#53657a', marginTop: 0 }}>
          Semana iniciada el {formatWeeklyQuestionDate(questionData.question.startsAt)}
        </p>
      )}

      {isAuthenticated ? (
        <form onSubmit={submitAnswer} style={{ display: 'grid', gap: '0.75rem', maxWidth: '680px' }}>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Tu respuesta
            <textarea
              value={answerText}
              onChange={(event) => setAnswerText(event.target.value)}
              rows={4}
              maxLength={1000}
              placeholder="Comparte una reflexión breve..."
            />
          </label>
          <button type="submit" style={{ justifySelf: 'start' }}>Compartir respuesta</button>
        </form>
      ) : (
        <p>Inicia sesión para responder a la pregunta de la semana.</p>
      )}
      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p role="alert">{errorMessage}</p>}

      <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1.25rem' }}>
        <h3 style={{ marginBottom: 0 }}>Respuestas de la comunidad</h3>
        {!questionData?.answers?.length ? (
          <p>Todavía no hay respuestas esta semana.</p>
        ) : questionData.answers.map((answer) => (
          <article
            key={answer.id}
            style={{
              padding: '1rem',
              background: '#fff',
              borderRadius: '12px',
              border: '1px solid #d0e7dd',
            }}
          >
            <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{answer.contenido}</p>
            <p style={{ marginBottom: 0, color: '#53657a', fontSize: '0.85rem' }}>
              {answer.authorLabel}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

function RapidSupportView({ currentUser, isAuthenticated }) {
  const [circles, setCircles] = useState([]);
  const [circleId, setCircleId] = useState('');
  const [note, setNote] = useState('');
  const [requests, setRequests] = useState([]);
  const [confirming, setConfirming] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setCircles([]);
      setRequests([]);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;

    Promise.all([
      authenticatedRequest('/api/v1/circles', accessToken),
      authenticatedRequest('/api/v1/circle-members', accessToken),
      authenticatedRequest('/api/v1/rapid-support/me', accessToken),
    ])
      .then(([allCircles, members, supportRequests]) => {
        const activeCircleIds = new Set(
          members
            .filter((member) => member.usuarioId === currentUser.id && member.estado === 'activo')
            .map((member) => member.circleId)
        );
        const available = allCircles.filter(
          (circle) => currentUser.rol === 'admin' || activeCircleIds.has(circle.id)
        );
        setCircles(available);
        setCircleId((current) =>
          available.some((circle) => circle.id === current) ? current : available[0]?.id || ''
        );
        setRequests(supportRequests);
        setErrorMessage('');
      })
      .catch((error) => setErrorMessage(error.message));
  }, [currentUser, isAuthenticated]);

  async function sendRapidSupport() {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken || !circleId) return;
    setStatusMessage('');
    setErrorMessage('');
    try {
      await authenticatedRequest(
        `/api/v1/circles/${encodeURIComponent(circleId)}/rapid-support`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ note }),
        }
      );
      setNote('');
      setConfirming(false);
      setStatusMessage('La solicitud fue enviada a los miembros activos del círculo.');
      setRequests(await authenticatedRequest('/api/v1/rapid-support/me', accessToken));
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function respondToSupport(requestId) {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    setStatusMessage('');
    setErrorMessage('');
    try {
      await authenticatedRequest(
        `/api/v1/rapid-support/${encodeURIComponent(requestId)}/respond`,
        accessToken,
        { method: 'POST' }
      );
      setRequests(await authenticatedRequest('/api/v1/rapid-support/me', accessToken));
      setStatusMessage('Has confirmado que estás disponible para apoyar.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) {
    return null;
  }

  const circleName =
    circles.find((circle) => circle.id === circleId)?.nombre || 'tu círculo';

  return (
    <section
      aria-labelledby="rapid-support-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#fff1f1',
        borderRadius: '16px',
        border: '1px solid #ecc5c5',
      }}
    >
      <h2 id="rapid-support-title">Apoyo rápido</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Cuando necesitas hablar ahora, avisa a los miembros activos de tu círculo.
      </p>

      {!circles.length ? (
        <p>Aún no perteneces a un círculo activo.</p>
      ) : !confirming ? (
        <>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600, maxWidth: '360px' }}>
            Círculo
            <select value={circleId} onChange={(event) => setCircleId(event.target.value)}>
              {circles.map((circle) => (
                <option key={circle.id} value={circle.id}>{circle.nombre}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            style={{
              marginTop: '1rem',
              background: '#b84b4b',
              color: '#fff',
              border: '1px solid #963939',
              borderRadius: '8px',
              padding: '0.75rem 1rem',
              fontWeight: 700,
            }}
          >
            Necesito hablar ahora
          </button>
        </>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem', maxWidth: '560px' }}>
          <p style={{ margin: 0 }}>
            Se notificará a los miembros activos de <strong>{circleName}</strong>.
          </p>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Nota opcional
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Ej.: Necesito conversar con calma..."
            />
          </label>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={sendRapidSupport}>Enviar solicitud</button>
            <button type="button" onClick={() => setConfirming(false)}>Cancelar</button>
          </div>
        </div>
      )}

      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p role="alert">{errorMessage}</p>}

      {requests.length > 0 && (
        <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1.25rem' }}>
          <h3 style={{ marginBottom: 0 }}>Solicitudes recibidas</h3>
          {requests.map((request) => {
            const recipient = request.recipients.find(
              (candidate) => candidate.userId === currentUser.id
            );
            return (
              <article
                key={request.id}
                style={{
                  padding: '1rem',
                  background: '#fff',
                  borderRadius: '12px',
                  border: '1px solid #ecc5c5',
                }}
              >
                <strong>Un miembro necesita hablar ahora.</strong>
                {request.note && <p>{request.note}</p>}
                {recipient?.status === 'responded' ? (
                  <p role="status">Has confirmado disponibilidad.</p>
                ) : (
                  <button type="button" onClick={() => respondToSupport(request.id)}>
                    Estoy disponible para apoyar
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}

      <p role="note" style={{ marginBottom: 0, marginTop: '1rem', color: '#77512f' }}>
        Este botón no reemplaza emergencias profesionales. Ante peligro inmediato,
        contacta a emergencias locales o servicios de crisis.
      </p>
    </section>
  );
}

function SharedDiaryView({ currentUser, isAuthenticated }) {
  const [circles, setCircles] = useState([]);
  const [circleId, setCircleId] = useState('');
  const [entries, setEntries] = useState([]);
  const [entryText, setEntryText] = useState('');
  const [supportTextByEntry, setSupportTextByEntry] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setCircles([]);
      setCircleId('');
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;

    Promise.all([
      authenticatedRequest('/api/v1/circles', accessToken),
      authenticatedRequest('/api/v1/circle-members', accessToken),
    ])
      .then(([allCircles, members]) => {
        const activeCircleIds = new Set(
          members
            .filter((member) => member.usuarioId === currentUser.id && member.estado === 'activo')
            .map((member) => member.circleId)
        );
        const availableCircles = allCircles.filter(
          (circle) => currentUser.rol === 'admin' || activeCircleIds.has(circle.id)
        );
        setCircles(availableCircles);
        setCircleId((current) =>
          availableCircles.some((circle) => circle.id === current) ? current : availableCircles[0]?.id || ''
        );
        setErrorMessage('');
      })
      .catch((error) => setErrorMessage(error.message));
  }, [currentUser, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !circleId) {
      setEntries([]);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    authenticatedRequest(`/api/v1/circles/${encodeURIComponent(circleId)}/diary`, accessToken)
      .then((data) => {
        setEntries(data);
        setErrorMessage('');
      })
      .catch((error) => setErrorMessage(error.message));
  }, [circleId, isAuthenticated]);

  async function submitEntry(event) {
    event.preventDefault();
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken || !circleId) return;
    setStatusMessage('');
    try {
      await authenticatedRequest(`/api/v1/circles/${encodeURIComponent(circleId)}/diary`, accessToken, {
        method: 'POST',
        body: JSON.stringify({ contenido: entryText }),
      });
      setEntryText('');
      setStatusMessage('Tu entrada quedó compartida en el círculo.');
      const data = await authenticatedRequest(
        `/api/v1/circles/${encodeURIComponent(circleId)}/diary`,
        accessToken
      );
      setEntries(data);
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function submitSupport(entryId) {
    const accessToken = localStorage.getItem('accessToken');
    const contenido = supportTextByEntry[entryId]?.trim();
    if (!accessToken || !circleId || !contenido) return;
    setStatusMessage('');
    try {
      await authenticatedRequest(
        `/api/v1/circles/${encodeURIComponent(circleId)}/diary/${encodeURIComponent(entryId)}/support`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({ contenido }),
        }
      );
      setSupportTextByEntry((current) => ({ ...current, [entryId]: '' }));
      setStatusMessage('Tu apoyo quedó registrado.');
      const data = await authenticatedRequest(
        `/api/v1/circles/${encodeURIComponent(circleId)}/diary`,
        accessToken
      );
      setEntries(data);
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  return (
    <section
      aria-labelledby="shared-diary-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f7fbff',
        borderRadius: '16px',
        border: '1px solid #dbe9f6',
      }}
    >
      <h2 id="shared-diary-title">Diario compartido del círculo</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Comparte una reflexión y deja mensajes de apoyo respetuosos.
      </p>

      {!isAuthenticated ? (
        <p>Inicia sesión para participar en el diario de tu círculo.</p>
      ) : !circles.length ? (
        <p>Aún no perteneces a un círculo activo.</p>
      ) : (
        <>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600, maxWidth: '360px' }}>
            Círculo
            <select value={circleId} onChange={(event) => setCircleId(event.target.value)}>
              {circles.map((circle) => (
                <option key={circle.id} value={circle.id}>{circle.nombre}</option>
              ))}
            </select>
          </label>

          <form onSubmit={submitEntry} style={{ display: 'grid', gap: '0.75rem', marginTop: '1rem' }}>
            <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
              ¿Qué te gustaría compartir?
              <textarea
                value={entryText}
                onChange={(event) => setEntryText(event.target.value)}
                rows={3}
                maxLength={2000}
                required
                placeholder="Escribe con tus propias palabras..."
              />
            </label>
            <button type="submit" style={{ justifySelf: 'start' }}>Compartir entrada</button>
          </form>

          {statusMessage && <p role="status">{statusMessage}</p>}
          {errorMessage && <p role="alert">{errorMessage}</p>}

          <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1.25rem' }}>
            {!entries.length ? (
              <p>Todavía no hay entradas compartidas.</p>
            ) : entries.map((entry) => (
              <article
                key={entry.id}
                style={{
                  padding: '1rem',
                  background: '#fff',
                  borderRadius: '12px',
                  border: '1px solid #dbe9f6',
                }}
              >
                <p style={{ marginTop: 0, whiteSpace: 'pre-wrap' }}>{entry.contenido}</p>
                <p style={{ color: '#53657a', fontSize: '0.85rem' }}>
                  {new Date(entry.createdAt).toLocaleString('es-ES')}
                </p>
                {entry.supports.map((support) => (
                  <p
                    key={support.id}
                    style={{
                      margin: '0.5rem 0',
                      padding: '0.65rem',
                      background: '#edf9f4',
                      borderRadius: '8px',
                    }}
                  >
                    <strong>Apoyo:</strong> {support.contenido}
                  </p>
                ))}
                <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
                  Responder con apoyo
                  <textarea
                    value={supportTextByEntry[entry.id] || ''}
                    onChange={(event) =>
                      setSupportTextByEntry((current) => ({
                        ...current,
                        [entry.id]: event.target.value,
                      }))
                    }
                    rows={2}
                    maxLength={2000}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => submitSupport(entry.id)}
                  style={{ marginTop: '0.5rem' }}
                >
                  Enviar apoyo
                </button>
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function ResourceLibraryView() {
  const [categories, setCategories] = useState([]);
  const [resources, setResources] = useState([]);
  const [category, setCategory] = useState('todas');
  const [type, setType] = useState('todos');
  const [search, setSearch] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`${apiUrl}/api/v1/resource-library`)
      .then((response) => response.json())
      .then((body) => {
        if (!active) return;
        setCategories(Array.isArray(body.data?.categories) ? body.data.categories : []);
        setResources(Array.isArray(body.data?.resources) ? body.data.resources : []);
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const filtered = filterResourceLibrary(resources, { category, type, search });

  return (
    <section
      aria-labelledby="resource-library-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f4fbff',
        borderRadius: '16px',
        border: '1px solid #d3e8f5',
      }}
    >
      <h2 id="resource-library-title">Biblioteca de recursos</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Artículos, vídeos, podcasts y guías curadas para acompañar tu cuidado.
      </p>
      <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Categoría
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="todas">Todas</option>
            {categories.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Tipo
          <select value={type} onChange={(event) => setType(event.target.value)}>
            <option value="todos">Todos</option>
            <option value="articulo">Artículo</option>
            <option value="video">Vídeo</option>
            <option value="podcast">Podcast</option>
            <option value="guia">Guía</option>
          </select>
        </label>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600, minWidth: '220px' }}>
          Buscar
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cuidado, comunicación, límites..."
          />
        </label>
      </div>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {!filtered.length ? (
        <p>No encontramos recursos con estos filtros.</p>
      ) : (
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {filtered.map((resource) => (
            <article
              key={resource.id}
              style={{
                padding: '1rem',
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #d5e8f2',
              }}
            >
              <p style={{ margin: '0 0 0.25rem', color: '#4d6d91', fontWeight: 700 }}>
                {resource.tipo} · {resource.categoria}
                {resource.duracion ? ` · ${resource.duracion}` : ''}
              </p>
              <h3 style={{ margin: '0 0 0.35rem' }}>{resource.titulo}</h3>
              <p style={{ marginTop: 0, color: '#53657a' }}>{resource.descripcion}</p>
              {resource.url && (
                <a href={resource.url}>Abrir recurso</a>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function DailyTipWidget({ currentUser, isAuthenticated }) {
  const [dailyTip, setDailyTip] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [consejo, setConsejo] = useState('');
  const [categoria, setCategoria] = useState('comunidad');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    let active = true;
    fetch(`${apiUrl}/api/v1/daily-tip`)
      .then((response) => response.json())
      .then((body) => {
        if (active) setDailyTip(body.data);
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function submitTip(event) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      setErrorMessage('Inicia sesión para aportar un consejo.');
      return;
    }
    try {
      const payload = normalizeDailyTipInput({ titulo, consejo, categoria });
      await authenticatedRequest('/api/v1/daily-tip', accessToken, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setTitulo('');
      setConsejo('');
      setCategoria('comunidad');
      setFormOpen(false);
      setStatusMessage('Tu consejo fue añadido a la comunidad.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  const canContribute =
    isAuthenticated &&
    (currentUser?.rol === 'admin' || currentUser?.rol === 'facilitador');
  const dayKey = getTipDayKey();

  return (
    <section
      aria-labelledby="daily-tip-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#fff8e8',
        borderRadius: '16px',
        border: '1px solid #ead79f',
      }}
    >
      <p style={{ margin: '0 0 0.35rem', color: '#83610d', fontWeight: 700 }}>
        CONSEJO DEL DÍA · {dayKey}
      </p>
      <h2 id="daily-tip-title">
        {dailyTip?.tip?.titulo || 'Cargando el consejo de hoy…'}
      </h2>
      {dailyTip?.tip && (
        <p style={{ marginTop: 0, color: '#53657a', lineHeight: 1.6 }}>
          {dailyTip.tip.consejo}
        </p>
      )}
      {dailyTip?.tip?.fuente && (
        <p style={{ color: '#6d6144', fontSize: '0.85rem' }}>
          Fuente: {dailyTip.tip.fuente}
        </p>
      )}

      {errorMessage && <p role="alert">{errorMessage}</p>}
      {statusMessage && <p role="status">{statusMessage}</p>}

      {canContribute && (
        formOpen ? (
          <form onSubmit={submitTip} style={{ display: 'grid', gap: '0.75rem', maxWidth: '680px' }}>
            <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
              Título
              <input
                value={titulo}
                onChange={(event) => setTitulo(event.target.value)}
                maxLength={120}
                required
              />
            </label>
            <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
              Consejo
              <textarea
                value={consejo}
                onChange={(event) => setConsejo(event.target.value)}
                rows={3}
                maxLength={500}
                required
              />
            </label>
            <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
              Categoría
              <select value={categoria} onChange={(event) => setCategoria(event.target.value)}>
                <option value="comunidad">Comunidad</option>
                <option value="autocuidado">Autocuidado</option>
                <option value="límites">Límites</option>
                <option value="descanso">Descanso</option>
                <option value="apoyo">Apoyo</option>
              </select>
            </label>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <button type="submit">Aportar consejo</button>
              <button type="button" onClick={() => setFormOpen(false)}>Cancelar</button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setFormOpen(true)}>
            Aportar consejo del día
          </button>
        )
      )}
    </section>
  );
}

function MentoringView({ currentUser, isAuthenticated }) {
  const [facilitators, setFacilitators] = useState([]);
  const [requests, setRequests] = useState([]);
  const [facilitatorId, setFacilitatorId] = useState('');
  const [preferredAt, setPreferredAt] = useState(
    toLocalDateTimeInput(new Date(Date.now() + 24 * 60 * 60 * 1000))
  );
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [topic, setTopic] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      setFacilitators([]);
      setRequests([]);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;

    Promise.all([
      authenticatedRequest('/api/v1/facilitators', accessToken),
      authenticatedRequest('/api/v1/mentoring/requests/me', accessToken),
    ])
      .then(([facilitatorList, requestList]) => {
        const activeFacilitators = facilitatorList.filter(
          (facilitator) => facilitator.activo !== false
        );
        setFacilitators(activeFacilitators);
        setRequests(requestList);
        setFacilitatorId((current) =>
          activeFacilitators.some((facilitator) => facilitator.id === current)
            ? current
            : activeFacilitators[0]?.id || ''
        );
      })
      .catch((error) => setErrorMessage(error.message));
  }, [currentUser, isAuthenticated]);

  async function submitRequest(event) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    const accessToken = localStorage.getItem('accessToken');
    try {
      const payload = normalizeMentoringInput({
        facilitatorId,
        topic,
        preferredAt: new Date(preferredAt).toISOString(),
        durationMinutes: Number(durationMinutes),
      });
      await authenticatedRequest('/api/v1/mentoring/requests', accessToken, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setTopic('');
      setStatusMessage('Tu solicitud fue enviada al facilitador.');
      setRequests(await authenticatedRequest('/api/v1/mentoring/requests/me', accessToken));
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function confirmRequest(requestId) {
    const accessToken = localStorage.getItem('accessToken');
    try {
      await authenticatedRequest(
        `/api/v1/mentoring/requests/${encodeURIComponent(requestId)}/confirm`,
        accessToken,
        { method: 'POST', body: JSON.stringify({}) }
      );
      setRequests(await authenticatedRequest('/api/v1/mentoring/requests/me', accessToken));
      setStatusMessage('La cita fue confirmada.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function cancelRequest(requestId) {
    const accessToken = localStorage.getItem('accessToken');
    try {
      await authenticatedRequest(
        `/api/v1/mentoring/requests/${encodeURIComponent(requestId)}/cancel`,
        accessToken,
        { method: 'POST' }
      );
      setRequests(await authenticatedRequest('/api/v1/mentoring/requests/me', accessToken));
      setStatusMessage('La cita fue cancelada.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function completeRequest(requestId) {
    const accessToken = localStorage.getItem('accessToken');
    try {
      await authenticatedRequest(
        `/api/v1/mentoring/requests/${encodeURIComponent(requestId)}/complete`,
        accessToken,
        { method: 'POST' }
      );
      setRequests(await authenticatedRequest('/api/v1/mentoring/requests/me', accessToken));
      setStatusMessage('La cita quedó registrada como completada.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) return null;

  const isFacilitator = currentUser?.rol === 'facilitador';
  const isAdmin = currentUser?.rol === 'admin';

  return (
    <section
      aria-labelledby="mentoring-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f5f7ff',
        borderRadius: '16px',
        border: '1px solid #d8def5',
      }}
    >
      <h2 id="mentoring-title">Mentoría 1:1</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Solicita una conversación privada con un facilitador y coordina una videollamada.
      </p>

      {!isFacilitator && !isAdmin && (
        <form onSubmit={submitRequest} style={{ display: 'grid', gap: '0.75rem', maxWidth: '680px' }}>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Facilitador
            <select value={facilitatorId} onChange={(event) => setFacilitatorId(event.target.value)}>
              {!facilitators.length && <option value="">No hay facilitadores disponibles</option>}
              {facilitators.map((facilitator) => (
                <option key={facilitator.id} value={facilitator.id}>
                  Facilitador {facilitator.usuarioId}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Tema de conversación
            <textarea
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              rows={3}
              maxLength={500}
              required
            />
          </label>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Fecha preferida
            <input
              type="datetime-local"
              value={preferredAt}
              onChange={(event) => setPreferredAt(event.target.value)}
              required
            />
          </label>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Duración
            <select value={durationMinutes} onChange={(event) => setDurationMinutes(event.target.value)}>
              <option value="30">30 minutos</option>
              <option value="45">45 minutos</option>
              <option value="60">60 minutos</option>
            </select>
          </label>
          <button type="submit" disabled={!facilitators.length} style={{ justifySelf: 'start' }}>
            Solicitar conversación
          </button>
        </form>
      )}

      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p role="alert">{errorMessage}</p>}

      <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1.25rem' }}>
        <h3 style={{ marginBottom: 0 }}>Mis solicitudes</h3>
        {!requests.length ? (
          <p>No tienes citas solicitadas.</p>
        ) : requests.map((request) => {
          const roomUrl = buildMentoringRoomUrl(request.roomName);
          return (
            <article
              key={request.id}
              style={{
                padding: '1rem',
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #d8def5',
              }}
            >
              <strong>{request.topic}</strong>
              <p style={{ marginBottom: '0.35rem' }}>
                Estado: {request.status} · {request.durationMinutes} minutos
              </p>
              <p style={{ color: '#53657a', marginTop: 0 }}>
                Preferida: {new Date(request.preferredAt).toLocaleString('es-ES')}
                {request.scheduledAt
                  ? ` · Confirmada: ${new Date(request.scheduledAt).toLocaleString('es-ES')}`
                  : ''}
              </p>
              {(isFacilitator || isAdmin) && request.status === 'pending' && (
                <button type="button" onClick={() => confirmRequest(request.id)}>
                  Confirmar cita
                </button>
              )}
              {(isFacilitator || isAdmin) && request.status === 'confirmed' && (
                <button type="button" onClick={() => completeRequest(request.id)}>
                  Completar
                </button>
              )}
              {request.status !== 'cancelled' && request.status !== 'completed' && (
                <button
                  type="button"
                  onClick={() => cancelRequest(request.id)}
                  style={{ marginLeft: '0.5rem' }}
                >
                  Cancelar
                </button>
              )}
              {request.status === 'confirmed' && roomUrl && (
                <a
                  href={roomUrl}
                  style={{ display: 'inline-block', marginLeft: '0.75rem' }}
                >
                  Abrir videollamada
                </a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function NewsletterView({ currentUser, isAuthenticated }) {
  const [subscription, setSubscription] = useState(null);
  const [preview, setPreview] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setSubscription(null);
      setPreview(null);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    Promise.all([
      authenticatedRequest('/api/v1/newsletter/subscription', accessToken),
      authenticatedRequest('/api/v1/newsletter/preview', accessToken),
    ])
      .then(([subscriptionData, previewData]) => {
        if (!active) return;
        setSubscription(subscriptionData);
        setPreview(previewData);
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  async function toggleSubscription() {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    setStatusMessage('');
    setErrorMessage('');
    try {
      const path = subscription?.enabled
        ? '/api/v1/newsletter/unsubscribe'
        : '/api/v1/newsletter/subscribe';
      const updated = await authenticatedRequest(path, accessToken, { method: 'POST' });
      setSubscription(updated);
      setStatusMessage(updated.enabled ? 'Suscripción activada.' : 'Suscripción cancelada.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  const normalizedPreview = normalizeNewsletterPreview(preview?.content);

  return (
    <section
      aria-labelledby="newsletter-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#eef6ff',
        borderRadius: '16px',
        border: '1px solid #cfe1f3',
      }}
    >
      <h2 id="newsletter-title">Newsletter semanal</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Un resumen con próximas sesiones, recursos y la pregunta de la semana.
      </p>

      {!isAuthenticated ? (
        <p>Inicia sesión para suscribirte al resumen semanal.</p>
      ) : (
        <>
          <button type="button" onClick={toggleSubscription}>
            {subscription?.enabled ? 'Cancelar suscripción' : 'Suscribirme'}
          </button>
          {statusMessage && <p role="status">{statusMessage}</p>}
          {errorMessage && <p role="alert">{errorMessage}</p>}
          {normalizedPreview.period && (
            <p style={{ color: '#53657a', marginTop: '1rem' }}>
              Resumen del {formatNewsletterDateRange(
                normalizedPreview.period.start,
                normalizedPreview.period.end
              )}
            </p>
          )}
          {preview?.template?.subject && (
            <div style={{ display: 'grid', gap: '0.75rem' }}>
              <h3 style={{ marginBottom: 0 }}>{preview.template.subject}</h3>
              <div
                style={{
                  padding: '1rem',
                  background: '#fff',
                  borderRadius: '12px',
                  border: '1px solid #d4e4f3',
                }}
              >
                <strong>Próximas sesiones</strong>
                <ul>
                  {normalizedPreview.sessions.length ? normalizedPreview.sessions.map((session) => (
                    <li key={session.id}>{session.titulo}</li>
                  )) : <li>No hay sesiones próximas.</li>}
                </ul>
                <strong>Recursos destacados</strong>
                <ul>
                  {normalizedPreview.resources.length ? normalizedPreview.resources.map((resource) => (
                    <li key={resource.id}>{resource.titulo}</li>
                  )) : <li>Próximamente tendremos recursos nuevos.</li>}
                </ul>
                {normalizedPreview.weeklyQuestion && (
                  <>
                    <strong>Pregunta de la semana</strong>
                    <p>{normalizedPreview.weeklyQuestion.pregunta}</p>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function PushNotificationsView({ currentUser, isAuthenticated }) {
  const [subscription, setSubscription] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setSubscription(null);
      setNotifications([]);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;

    let active = true;
    Promise.all([
      authenticatedRequest('/api/v1/web-push/subscription', accessToken),
      authenticatedRequest('/api/v1/web-push/notifications/me', accessToken),
    ])
      .then(([subscriptionData, notificationData]) => {
        if (!active) return;
        setSubscription(subscriptionData);
        setNotifications(notificationData);
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });

    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  async function registerPush() {
    setStatusMessage('');
    setErrorMessage('');
    if (!isWebPushSupported()) {
      setErrorMessage('Este navegador no admite notificaciones push web.');
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    try {
      await navigator.serviceWorker.register('/sw.js');
      const registration = await navigator.serviceWorker.ready;
      const permission =
        Notification.permission === 'default'
          ? await Notification.requestPermission()
          : Notification.permission;
      if (permission !== 'granted') {
        setErrorMessage('La autorización de notificaciones fue rechazada.');
        return;
      }
      const pushSubscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: null,
      });
      const subscriptionData = await authenticatedRequest(
        '/api/v1/web-push/subscribe',
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify(pushSubscription.toJSON()),
        }
      );
      setSubscription(subscriptionData);
      setStatusMessage('Las notificaciones push quedaron activadas.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function unregisterPush() {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    setStatusMessage('');
    setErrorMessage('');
    try {
      const registration = await navigator.serviceWorker?.getRegistration();
      const pushSubscription = await registration?.pushManager?.getSubscription();
      if (pushSubscription) await pushSubscription.unsubscribe();
      const subscriptionData = await authenticatedRequest(
        '/api/v1/web-push/unsubscribe',
        accessToken,
        { method: 'POST' }
      );
      setSubscription(subscriptionData);
      setStatusMessage('Las notificaciones push quedaron desactivadas.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function sendTestNotification() {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    setStatusMessage('');
    setErrorMessage('');
    try {
      await authenticatedRequest('/api/v1/web-push/test', accessToken, {
        method: 'POST',
        body: JSON.stringify({ category: 'check-in' }),
      });
      setNotifications(await authenticatedRequest('/api/v1/web-push/notifications/me', accessToken));
      setStatusMessage('Se creó una notificación de prueba.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) return null;

  return (
    <section
      aria-labelledby="push-notifications-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f4f8ff',
        borderRadius: '16px',
        border: '1px solid #d6e3f3',
      }}
    >
      <h2 id="push-notifications-title">Notificaciones push</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Activa recordatorios de sesiones, check-ins y mensajes del círculo.
      </p>
      {!isWebPushSupported() ? (
        <p role="alert">Este navegador no admite notificaciones push web.</p>
      ) : (
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          {subscription?.enabled ? (
            <button type="button" onClick={unregisterPush}>Desactivar</button>
          ) : (
            <button type="button" onClick={registerPush}>Activar notificaciones</button>
          )}
          <button type="button" onClick={sendTestNotification}>Enviar prueba</button>
        </div>
      )}
      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {notifications.length > 0 && (
        <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1rem' }}>
          {notifications.slice(0, 5).map((notification) => (
            <article
              key={notification.id}
              style={{
                padding: '0.85rem',
                background: '#fff',
                borderRadius: '10px',
                border: '1px solid #d8e5f2',
              }}
            >
              <strong>{notification.title}</strong>
              <p style={{ marginBottom: 0 }}>{notification.body}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function NotificationPreferencesView({ currentUser, isAuthenticated }) {
  const [preferences, setPreferences] = useState(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setPreferences(null);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    authenticatedRequest('/api/v1/notification-preferences/me', accessToken)
      .then((data) => {
        if (active) setPreferences(normalizeNotificationPreferences(data));
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  function updateChannel(channel, category, enabled) {
    setPreferences((current) => ({
      ...current,
      [channel]: {
        ...current[channel],
        [category]: enabled,
      },
    }));
  }

  async function savePreferences(event) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken || !preferences) return;
    try {
      const saved = await authenticatedRequest(
        '/api/v1/notification-preferences/me',
        accessToken,
        {
          method: 'PUT',
          body: JSON.stringify(preferences),
        }
      );
      setPreferences(normalizeNotificationPreferences(saved));
      setStatusMessage('Preferencias guardadas.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) return null;

  return (
    <section
      aria-labelledby="notification-preferences-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f7faff',
        borderRadius: '16px',
        border: '1px solid #d6e3f3',
      }}
    >
      <h2 id="notification-preferences-title">Preferencias de notificaciones</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Elige qué recibir por push o email y con qué frecuencia.
      </p>
      {!preferences ? (
        <p>Cargando preferencias…</p>
      ) : (
        <form onSubmit={savePreferences} style={{ display: 'grid', gap: '1rem' }}>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600, maxWidth: '260px' }}>
            Frecuencia
            <select
              value={preferences.frequency}
              onChange={(event) =>
                setPreferences((current) => ({
                  ...current,
                  frequency: event.target.value,
                }))
              }
            >
              {NOTIFICATION_FREQUENCIES.map((frequency) => (
                <option key={frequency.value} value={frequency.value}>
                  {frequency.label}
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: 'grid', gap: '0.5rem' }}>
            {NOTIFICATION_CATEGORIES.map((category) => (
              <div
                key={category.id}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(160px, 1fr) repeat(2, minmax(100px, 0.35fr))',
                  alignItems: 'center',
                  gap: '1rem',
                }}
              >
                <strong>{category.label}</strong>
                <label>
                  <input
                    type="checkbox"
                    checked={preferences.push[category.id]}
                    onChange={(event) => updateChannel('push', category.id, event.target.checked)}
                  />{' '}
                  Push
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={preferences.email[category.id]}
                    onChange={(event) => updateChannel('email', category.id, event.target.checked)}
                  />{' '}
                  Email
                </label>
              </div>
            ))}
          </div>

          <button type="submit" style={{ justifySelf: 'start' }}>
            Guardar preferencias
          </button>
        </form>
      )}
      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </section>
  );
}

function DoNotDisturbView({ currentUser, isAuthenticated }) {
  const [settings, setSettings] = useState({
    enabled: false,
    startTime: '22:00',
    endTime: '07:00',
    mutedNow: false,
  });
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) return;
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    authenticatedRequest('/api/v1/do-not-disturb/me', accessToken)
      .then((data) => {
        if (active) setSettings(data);
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  async function saveSettings(event) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    try {
      const saved = await authenticatedRequest(
        '/api/v1/do-not-disturb/me',
        accessToken,
        {
          method: 'PUT',
          body: JSON.stringify(settings),
        }
      );
      setSettings(saved);
      setStatusMessage('Configuración de silencio guardada.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) return null;
  const mutedNow = isDoNotDisturbActive(settings);

  return (
    <section
      aria-labelledby="do-not-disturb-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f3f6fa',
        borderRadius: '16px',
        border: '1px solid #d8e1ec',
      }}
    >
      <h2 id="do-not-disturb-title">Modo no molestar</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Silencia notificaciones push y email durante tu horario de trabajo o descanso.
      </p>
      <form onSubmit={saveSettings} style={{ display: 'grid', gap: '0.75rem', maxWidth: '520px' }}>
        <label>
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                enabled: event.target.checked,
              }))
            }
          />{' '}
          Activar modo no molestar
        </label>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Desde
            <input
              type="time"
              value={settings.startTime}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  startTime: event.target.value,
                }))
              }
              required
            />
          </label>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Hasta
            <input
              type="time"
              value={settings.endTime}
              onChange={(event) =>
                setSettings((current) => ({
                  ...current,
                  endTime: event.target.value,
                }))
              }
              required
            />
          </label>
        </div>
        <button type="submit" style={{ justifySelf: 'start' }}>Guardar horario</button>
      </form>
      <p role="status" style={{ marginBottom: 0, fontWeight: 600 }}>
        Estado actual: {settings.enabled && mutedNow ? 'silenciado' : 'activo'}
      </p>
      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </section>
  );
}

function EmpathicNudgeView({ currentUser, isAuthenticated }) {
  const [nudge, setNudge] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setNudge(null);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    authenticatedRequest('/api/v1/nudges/me', accessToken)
      .then((data) => {
        if (active) setNudge(data);
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  async function dismissNudge() {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken || !nudge) return;
    try {
      await authenticatedRequest(
        `/api/v1/nudges/${encodeURIComponent(nudge.id)}/dismiss`,
        accessToken,
        { method: 'POST' }
      );
      setNudge(null);
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated || (!nudge && !errorMessage)) return null;

  return (
    <section
      aria-labelledby="empathic-nudge-title"
      style={{
        margin: '1.5rem 0',
        padding: '1.25rem',
        background: '#fffaf0',
        borderRadius: '16px',
        border: '1px solid #ecd9a8',
      }}
    >
      <h2 id="empathic-nudge-title" style={{ marginTop: 0 }}>Un recordatorio amable</h2>
      {nudge ? (
        <>
          <p>{nudge.message || buildEmpathicNudge(nudge.elapsedDays)}</p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => window.location.assign('/')}>
              Hacer check-in
            </button>
            <button type="button" onClick={dismissNudge}>
              Ahora no
            </button>
          </div>
        </>
      ) : (
        errorMessage && <p role="alert">{errorMessage}</p>
      )}
    </section>
  );
}

function WeeklySummaryView({ currentUser, isAuthenticated }) {
  const [circles, setCircles] = useState([]);
  const [circleId, setCircleId] = useState('');
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setCircles([]);
      setSummary(null);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;

    Promise.all([
      authenticatedRequest('/api/v1/circles', accessToken),
      authenticatedRequest('/api/v1/circle-members', accessToken),
    ])
      .then(([allCircles, members]) => {
        const activeIds = new Set(
          members
            .filter((member) => member.usuarioId === currentUser.id && member.estado === 'activo')
            .map((member) => member.circleId)
        );
        const available = allCircles.filter(
          (circle) => currentUser.rol === 'admin' || activeIds.has(circle.id)
        );
        setCircles(available);
        setCircleId((current) =>
          available.some((circle) => circle.id === current) ? current : available[0]?.id || ''
        );
      })
      .catch((error) => setErrorMessage(error.message));
  }, [currentUser, isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !circleId) {
      setSummary(null);
      setHistory([]);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    authenticatedRequest(
      `/api/v1/circles/${encodeURIComponent(circleId)}/weekly-summary`,
      accessToken
    )
      .then((data) => {
        if (!active) return;
        setSummary(data);
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    authenticatedRequest(
      `/api/v1/circles/${encodeURIComponent(circleId)}/weekly-summary/history`,
      accessToken
    )
      .then((data) => {
        if (active) setHistory(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [circleId, isAuthenticated]);

  async function generateSummary() {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken || !circleId) return;
    setErrorMessage('');
    try {
      const generated = await authenticatedRequest(
        `/api/v1/circles/${encodeURIComponent(circleId)}/weekly-summary/generate`,
        accessToken,
        { method: 'POST' }
      );
      setSummary(generated);
      setHistory(await authenticatedRequest(
        `/api/v1/circles/${encodeURIComponent(circleId)}/weekly-summary/history`,
        accessToken
      ));
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) return null;

  return (
    <section
      aria-labelledby="weekly-summary-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#eef7f4',
        borderRadius: '16px',
        border: '1px solid #cfe5dc',
      }}
    >
      <h2 id="weekly-summary-title">Resumen semanal automático</h2>
      {!circles.length ? (
        <p>Aún no perteneces a un círculo activo.</p>
      ) : (
        <>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600, maxWidth: '360px' }}>
            Círculo
            <select value={circleId} onChange={(event) => setCircleId(event.target.value)}>
              {circles.map((circle) => (
                <option key={circle.id} value={circle.id}>{circle.nombre}</option>
              ))}
            </select>
          </label>
          <button type="button" onClick={generateSummary} style={{ marginTop: '1rem' }}>
            Generar resumen
          </button>
          {errorMessage && <p role="alert">{errorMessage}</p>}
          {summary && (
            <div
              style={{
                marginTop: '1rem',
                padding: '1rem',
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #d5e8df',
              }}
            >
              <strong>{formatWeeklySummary(summary)}</strong>
              {summary.template?.html && (
                <p style={{ color: '#53657a', marginBottom: 0 }}>
                  Plantilla email lista para enviar.
                </p>
              )}
            </div>
          )}
          {history.length > 0 && (
            <p style={{ color: '#53657a', marginBottom: 0 }}>
              Últimos resúmenes generados: {history.length}
            </p>
          )}
        </>
      )}
    </section>
  );
}

function FacilitatorDashboardView({ currentUser, isAuthenticated }) {
  const [dashboard, setDashboard] = useState(null);
  const [circleFilter, setCircleFilter] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setDashboard(null);
      return;
    }
    if (currentUser.rol !== 'facilitador' && currentUser.rol !== 'admin') {
      setDashboard(null);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    authenticatedRequest('/api/v1/facilitator/dashboard', accessToken)
      .then((data) => {
        if (!active) return;
        setDashboard(data);
        setCircleFilter('');
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  if (!isAuthenticated) return null;
  if (currentUser?.rol !== 'facilitador' && currentUser?.rol !== 'admin') return null;

  return (
    <section
      aria-labelledby="facilitator-dashboard-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f4f8ff',
        borderRadius: '16px',
        border: '1px solid #d7e3f4',
      }}
    >
      <h2 id="facilitator-dashboard-title">Panel de facilitador</h2>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {!dashboard ? (
        <p>Cargando tus círculos y próximas sesiones…</p>
      ) : (
        <>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
            <StatCard label="Círculos" value={dashboard.stats.circlesCount} />
            <StatCard label="Miembros activos" value={dashboard.stats.activeMembersCount} tone="#edf9f0" />
            <StatCard label="Próximas sesiones" value={dashboard.stats.upcomingSessionsCount} tone="#fff5de" />
            <StatCard label="Alertas de riesgo" value={dashboard.stats.riskAlertsCount} tone="#ffe6e6" />
            <StatCard label="Alertas de abandono" value={dashboard.stats.abandonmentAlertsCount} tone="#f5ebff" />
          </div>

          {dashboard.circles.length > 1 && (
            <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600, maxWidth: '360px' }}>
              Círculo
              <select value={circleFilter} onChange={(event) => setCircleFilter(event.target.value)}>
                <option value="">Todos</option>
                {dashboard.circles.map((circle) => (
                  <option key={circle.id} value={circle.id}>{circle.nombre}</option>
                ))}
              </select>
            </label>
          )}

          <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1rem' }}>
            {dashboard.circles
              .filter((circle) => !circleFilter || circle.id === circleFilter)
              .map((circle) => (
                <article
                  key={circle.id}
                  style={{
                    padding: '1rem',
                    background: '#fff',
                    borderRadius: '12px',
                    border: '1px solid #d7e3f4',
                  }}
                >
                  <h3 style={{ marginTop: 0 }}>{circle.nombre}</h3>
                  <p style={{ color: '#53657a', marginTop: 0 }}>
                    {circle.tema || 'Sin tema'} · {circle.members.length} miembros activos
                  </p>
                  <strong>Próximas sesiones</strong>
                  {circle.upcomingSessions.length ? (
                    <ul>
                      {circle.upcomingSessions.slice(0, 5).map((session) => (
                        <li key={session.id}>
                          {session.titulo} · {formatFacilitatorSessionDate(session.fechaProgramada)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p style={{ color: '#53657a' }}>No hay sesiones próximas.</p>
                  )}
                </article>
              ))}
          </div>

          <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1rem' }}>
            <h3 style={{ marginBottom: 0 }}>Guiones y alertas</h3>
            {filterFacilitatorAlerts(dashboard.alerts.risk, circleFilter).length ? (
              filterFacilitatorAlerts(dashboard.alerts.risk, circleFilter).map((alert) => (
                <article key={alert.id} style={{ padding: '0.85rem', background: '#fff4f4', borderRadius: '10px' }}>
                  <strong>Riesgo emocional:</strong> {alert.mensaje || alert.memberId}
                </article>
              ))
            ) : (
              <p style={{ color: '#53657a' }}>No hay alertas de riesgo pendientes.</p>
            )}
            {filterFacilitatorAlerts(dashboard.alerts.abandonment, circleFilter).length ? (
              filterFacilitatorAlerts(dashboard.alerts.abandonment, circleFilter).map((alert) => (
                <article key={alert.id} style={{ padding: '0.85rem', background: '#fff8e8', borderRadius: '10px' }}>
                  <strong>Abandono:</strong> {alert.mensaje || alert.memberId}
                </article>
              ))
            ) : (
              <p style={{ color: '#53657a' }}>No hay alertas de abandono pendientes.</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function FacilitatorTrainingView({ currentUser, isAuthenticated }) {
  const [modules, setModules] = useState([]);
  const [progress, setProgress] = useState({
    completedCount: 0,
    total: 0,
    percentage: 0,
  });
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setModules([]);
      return;
    }
    if (currentUser.rol !== 'facilitador' && currentUser.rol !== 'admin') {
      setModules([]);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    authenticatedRequest('/api/v1/facilitator/training/modules', accessToken)
      .then((data) => {
        if (!active) return;
        setModules(data.modules);
        setProgress(data.progress);
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  async function completeModule(moduleId) {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    setStatusMessage('');
    setErrorMessage('');
    try {
      const updatedProgress = await authenticatedRequest(
        `/api/v1/facilitator/training/modules/${encodeURIComponent(moduleId)}/complete`,
        accessToken,
        { method: 'POST' }
      );
      setProgress(updatedProgress);
      setModules((current) =>
        current.map((module) =>
          module.id === moduleId ? { ...module, completed: true } : module
        )
      );
      setStatusMessage('Módulo completado.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) return null;
  if (currentUser?.rol !== 'facilitador' && currentUser?.rol !== 'admin') return null;

  const calculated = calculateTrainingProgress(modules);

  return (
    <section
      aria-labelledby="facilitator-training-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f4faf7',
        borderRadius: '16px',
        border: '1px solid #d2e7db',
      }}
    >
      <h2 id="facilitator-training-title">Formación de facilitadores</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Recorrido básico para acompañar con escucha, límites y seguridad.
      </p>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {statusMessage && <p role="status">{statusMessage}</p>}
      <p style={{ fontWeight: 600 }}>
        Progreso: {calculated.completedCount} de {calculated.total} módulos ({calculated.percentage}%)
      </p>
      <progress
        aria-label="Progreso de formación"
        value={calculated.percentage}
        max="100"
        style={{ width: '100%', marginBottom: '1rem' }}
      />
      <div style={{ display: 'grid', gap: '0.75rem' }}>
        {modules.map((module) => (
          <article
            key={module.id}
            style={{
              padding: '1rem',
              background: '#fff',
              borderRadius: '12px',
              border: module.completed ? '2px solid #68a78d' : '1px solid #d6e4dc',
            }}
          >
            <h3 style={{ marginTop: 0 }}>{module.title}</h3>
            <p style={{ color: '#53657a' }}>{module.description}</p>
            <strong>{module.durationMinutes} minutos</strong>
            <ul>
              {module.lessons.map((lesson) => (
                <li key={lesson}>{lesson}</li>
              ))}
            </ul>
            {module.completed ? (
              <p role="status" style={{ fontWeight: 600, color: '#2d6b4f' }}>
                Completado
              </p>
            ) : (
              <button type="button" onClick={() => completeModule(module.id)}>
                Marcar como completado
              </button>
            )}
          </article>
        ))}
      </div>
      {progress.completedCount !== calculated.completedCount && (
        <p role="status">Progreso actualizado.</p>
      )}
    </section>
  );
}

function FacilitatorSupervisionView({ currentUser, isAuthenticated }) {
  const [sessions, setSessions] = useState([]);
  const [facilitators, setFacilitators] = useState([]);
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState(
    toLocalDateTimeInput(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000))
  );
  const [duracionMinutos, setDuracionMinutos] = useState('60');
  const [participantes, setParticipantes] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || !currentUser) {
      setSessions([]);
      setFacilitators([]);
      return;
    }
    if (currentUser.rol !== 'facilitador' && currentUser.rol !== 'admin') {
      setSessions([]);
      setFacilitators([]);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    Promise.all([
      authenticatedRequest('/api/v1/facilitator/supervisions', accessToken),
      authenticatedRequest('/api/v1/facilitators', accessToken),
    ])
      .then(([sessionList, facilitatorList]) => {
        if (!active) return;
        setSessions(sessionList);
        setFacilitators(
          facilitatorList.filter(
            (facilitator) =>
              facilitator.usuarioId !== currentUser.id && facilitator.activo !== false
          )
        );
        setErrorMessage('');
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  async function createSupervision(event) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    try {
      const payload = normalizeSupervisionInput({
        titulo,
        fecha: new Date(fecha).toISOString(),
        duracionMinutos: Number(duracionMinutos),
        participantes,
      });
      await authenticatedRequest('/api/v1/facilitator/supervisions', accessToken, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setTitulo('');
      setParticipantes([]);
      setStatusMessage('Supervisión mensual agendada.');
      setSessions(await authenticatedRequest('/api/v1/facilitator/supervisions', accessToken));
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  async function updateState(sessionId, state) {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    setStatusMessage('');
    setErrorMessage('');
    try {
      await authenticatedRequest(
        `/api/v1/facilitator/supervisions/${encodeURIComponent(sessionId)}/state`,
        accessToken,
        {
          method: 'PATCH',
          body: JSON.stringify({ state }),
        }
      );
      setSessions(await authenticatedRequest('/api/v1/facilitator/supervisions', accessToken));
      setStatusMessage('Estado actualizado.');
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) return null;
  if (currentUser?.rol !== 'facilitador' && currentUser?.rol !== 'admin') return null;

  return (
    <section
      aria-labelledby="facilitator-supervision-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f7f4ff',
        borderRadius: '16px',
        border: '1px solid #ddd5f1',
      }}
    >
      <h2 id="facilitator-supervision-title">Supervisión de facilitadores</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Agenda sesiones grupales mensuales para compartir casos, límites y aprendizaje.
      </p>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {statusMessage && <p role="status">{statusMessage}</p>}

      <form onSubmit={createSupervision} style={{ display: 'grid', gap: '0.75rem', maxWidth: '680px' }}>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Título
          <input value={titulo} onChange={(event) => setTitulo(event.target.value)} required />
        </label>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Fecha
          <input
            type="datetime-local"
            value={fecha}
            onChange={(event) => setFecha(event.target.value)}
            required
          />
        </label>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Duración
          <select value={duracionMinutos} onChange={(event) => setDuracionMinutos(event.target.value)}>
            <option value="60">60 minutos</option>
            <option value="90">90 minutos</option>
            <option value="120">120 minutos</option>
          </select>
        </label>
        {facilitators.length > 0 && (
          <fieldset style={{ border: '1px solid #ddd5f1', borderRadius: '10px' }}>
            <legend>Participantes adicionales</legend>
            {facilitators.map((facilitator) => (
              <label key={facilitator.id} style={{ display: 'block', margin: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={participantes.includes(facilitator.usuarioId)}
                  onChange={(event) =>
                    setParticipantes((current) =>
                      event.target.checked
                        ? [...new Set([...current, facilitator.usuarioId])]
                        : current.filter((id) => id !== facilitator.usuarioId)
                    )
                  }
                />{' '}
                Facilitador {facilitator.usuarioId}
              </label>
            ))}
          </fieldset>
        )}
        <button type="submit" style={{ justifySelf: 'start' }}>Agendar supervisión</button>
      </form>

      <div style={{ display: 'grid', gap: '0.75rem', marginTop: '1.25rem' }}>
        <h3 style={{ marginBottom: 0 }}>Próximas supervisiones</h3>
        {!sessions.length ? (
          <p>No tienes supervisiones agendadas.</p>
        ) : sessions.map((session) => {
          const roomUrl = buildSupervisionRoomUrl(session.roomName);
          return (
            <article
              key={session.id}
              style={{
                padding: '1rem',
                background: '#fff',
                borderRadius: '12px',
                border: '1px solid #ddd5f1',
              }}
            >
              <strong>{session.titulo}</strong>
              <p style={{ color: '#53657a', marginBottom: '0.35rem' }}>
                {new Date(session.fecha).toLocaleString('es-ES')} · {session.duracionMinutos} minutos
              </p>
              <p style={{ marginTop: 0 }}>Estado: {session.estado}</p>
              {session.estado === 'programada' && (
                <button type="button" onClick={() => updateState(session.id, 'en_curso')}>
                  Iniciar supervisión
                </button>
              )}
              {session.estado === 'en_curso' && (
                <button type="button" onClick={() => updateState(session.id, 'finalizada')}>
                  Finalizar
                </button>
              )}
              {session.estado !== 'cancelada' && session.estado !== 'finalizada' && roomUrl && (
                <a href={roomUrl} style={{ marginLeft: '0.75rem' }}>Abrir sala</a>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

function FacilitatorRatingView({ currentUser, isAuthenticated }) {
  const [facilitators, setFacilitators] = useState([]);
  const [facilitatorId, setFacilitatorId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [score, setScore] = useState(5);
  const [comment, setComment] = useState('');
  const [summary, setSummary] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated) {
      setFacilitators([]);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    authenticatedRequest('/api/v1/facilitators', accessToken)
      .then((data) => {
        const active = data.filter((facilitator) => facilitator.activo !== false);
        setFacilitators(active);
        setFacilitatorId((current) =>
          active.some((facilitator) => facilitator.id === current)
            ? current
            : active[0]?.id || ''
        );
      })
      .catch((error) => setErrorMessage(error.message));
  }, [isAuthenticated]);

  useEffect(() => {
    if (!facilitatorId) {
      setSummary(null);
      return;
    }
    fetch(`${apiUrl}/api/v1/facilitators/${encodeURIComponent(facilitatorId)}/ratings`)
      .then((response) => response.json())
      .then((body) => setSummary(body.data?.summary || null))
      .catch((error) => setErrorMessage(error.message));
  }, [facilitatorId]);

  async function submitRating(event) {
    event.preventDefault();
    setStatusMessage('');
    setErrorMessage('');
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    try {
      const payload = normalizeFacilitatorRatingInput({
        facilitatorId,
        sessionId,
        score,
        comment,
      });
      await authenticatedRequest('/api/v1/facilitator-ratings', accessToken, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setComment('');
      setSessionId('');
      setStatusMessage('Tu valoración fue registrada de forma anónima.');
      const ratings = await fetch(
        `${apiUrl}/api/v1/facilitators/${encodeURIComponent(facilitatorId)}/ratings`
      ).then((response) => response.json());
      setSummary(ratings.data?.summary || null);
    } catch (error) {
      setErrorMessage(error.message);
    }
  }

  if (!isAuthenticated) return null;

  return (
    <section
      aria-labelledby="facilitator-rating-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#fffaf3',
        borderRadius: '16px',
        border: '1px solid #ecdcb2',
      }}
    >
      <h2 id="facilitator-rating-title">Calificación de facilitadores</h2>
      <p style={{ marginTop: 0, color: '#53657a' }}>
        Valora de forma anónima tu experiencia con un facilitador.
      </p>
      {!facilitators.length ? (
        <p>No hay facilitadores disponibles.</p>
      ) : (
        <form onSubmit={submitRating} style={{ display: 'grid', gap: '0.75rem', maxWidth: '680px' }}>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Facilitador
            <select value={facilitatorId} onChange={(event) => setFacilitatorId(event.target.value)}>
              {facilitators.map((facilitator) => (
                <option key={facilitator.id} value={facilitator.id}>
                  Facilitador {facilitator.usuarioId}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Sesión
            <input
              value={sessionId}
              onChange={(event) => setSessionId(event.target.value)}
              placeholder="ID de la sesión"
              required
            />
          </label>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Puntuación
            <select value={score} onChange={(event) => setScore(Number(event.target.value))}>
              {[1, 2, 3, 4, 5].map((value) => (
                <option key={value} value={value}>{value} / 5</option>
              ))}
            </select>
          </label>
          <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
            Comentario opcional
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              rows={3}
              maxLength={1000}
            />
          </label>
          <button type="submit" style={{ justifySelf: 'start' }}>Enviar valoración</button>
        </form>
      )}
      {summary && (
        <p role="status" style={{ marginTop: '1rem', fontWeight: 600 }}>
          Promedio: {summary.average === null ? 'Sin valoraciones' : `${summary.average}/5`} ·
          {' '}{summary.reviewCount} valoración(es)
        </p>
      )}
      {statusMessage && <p role="status">{statusMessage}</p>}
      {errorMessage && <p role="alert">{errorMessage}</p>}
    </section>
  );
}

function ImpactReportView({ currentUser, isAuthenticated }) {
  const [report, setReport] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isAuthenticated || currentUser?.rol !== 'admin') {
      setReport(null);
      return;
    }
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) return;
    let active = true;
    authenticatedRequest('/api/v1/impact-report', accessToken)
      .then((data) => {
        if (active) setReport(data);
      })
      .catch((error) => {
        if (active) setErrorMessage(error.message);
      });
    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated]);

  if (!isAuthenticated || currentUser?.rol !== 'admin') return null;

  return (
    <section
      aria-labelledby="impact-report-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f3f7fb',
        borderRadius: '16px',
        border: '1px solid #d6e3f0',
      }}
    >
      <h2 id="impact-report-title">Reporte de impacto</h2>
      {errorMessage && <p role="alert">{errorMessage}</p>}
      {!report ? (
        <p>Cargando métricas agregadas…</p>
      ) : (
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <StatCard label="Círculos activos" value={report.metrics.activeCircles} />
          <StatCard label="Miembros activos" value={report.metrics.activeMembers} tone="#edf9f0" />
          <StatCard label="Sesiones realizadas" value={report.metrics.sessionsHeld} tone="#fff5de" />
          <StatCard label="Asistencias" value={report.metrics.attendanceRecords} tone="#f5ebff" />
          <StatCard label="Participaciones" value={report.metrics.participationRecords} tone="#e7f2ff" />
          <StatCard label="Retención" value={formatImpactPercentage(report.metrics.retentionRate)} tone="#edf9f0" />
          <StatCard label="Conexiones formadas" value={report.metrics.connectionsFormed} tone="#fff5de" />
          <StatCard label="Bienestar medio" value={formatImpactAverage(report.metrics.checkInAverage)} tone="#e7f2ff" />
          <StatCard label="Reducción de burnout" value={formatImpactPercentage(report.metrics.burnoutReduction)} tone="#ffe6e6" />
          <StatCard label="Alertas de riesgo" value={report.metrics.riskAlertsCount} tone="#fff0de" />
          <StatCard label="Recursos disponibles" value={report.metrics.referralResourcesAvailable} tone="#edf9f0" />
        </div>
      )}
    </section>
  );
}

function CheckInHistoryView({ currentUser, isAuthenticated }) {
  const [period, setPeriod] = useState('month');
  const [history, setHistory] = useState([]);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;
    let localHistory = [];
    try {
      const saved = JSON.parse(localStorage.getItem('dailyCheckIns') || '[]');
      localHistory = Array.isArray(saved) ? saved : [];
    } catch {
      localHistory = [];
    }

    if (!isAuthenticated) {
      setHistory(localHistory);
      setErrorMessage('');
      return () => {
        active = false;
      };
    }

    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      setHistory(localHistory);
      return () => {
        active = false;
      };
    }

    fetchCheckInHistory(accessToken, period)
      .then((apiHistory) => {
        if (!active) return;
        const combined = new Map();
        [...localHistory, ...(Array.isArray(apiHistory) ? apiHistory : [])].forEach((checkIn) => {
          const key = checkIn.id || `${checkIn.respondidoEn || checkIn.createdAt}-${checkIn.escala}`;
          combined.set(key, checkIn);
        });
        setHistory([...combined.values()]);
        setErrorMessage('');
      })
      .catch((error) => {
        if (!active) return;
        setHistory(localHistory);
        setErrorMessage(error.message);
      });

    return () => {
      active = false;
    };
  }, [currentUser, isAuthenticated, period]);

  const chartPoints = buildCheckInHistoryChart(history, period);
  const average = calculateCheckInAverage(chartPoints);
  const width = 640;
  const height = 220;
  const left = 24;
  const right = 616;
  const top = 20;
  const bottom = 190;
  const plotWidth = right - left;
  const plotHeight = bottom - top;
  const positions = chartPoints.map((point, index) => {
    const x = chartPoints.length === 1 ? (left + right) / 2 : left + (index * plotWidth) / (chartPoints.length - 1);
    const y = bottom - ((point.escala - 1) / 9) * plotHeight;
    return { ...point, x, y };
  });
  const linePoints = positions.map((point) => `${point.x},${point.y}`).join(' ');

  return (
    <section
      aria-labelledby="check-in-history-title"
      style={{
        margin: '2rem 0',
        padding: '1.5rem',
        background: '#f7fafd',
        borderRadius: '16px',
        border: '1px solid #dfeaf4',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h2 id="check-in-history-title">Historial de check-ins</h2>
          <p style={{ marginTop: 0, color: '#53657a' }}>
            Evolución emocional de tu bienestar
          </p>
        </div>
        <label style={{ display: 'grid', gap: '0.35rem', fontWeight: 600 }}>
          Período
          <select value={period} onChange={(event) => setPeriod(event.target.value)}>
            {CHECK_IN_HISTORY_FILTERS.map((filter) => (
              <option key={filter.value} value={filter.value}>
                {filter.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {errorMessage && <p role="alert">No se pudo actualizar desde la API: {errorMessage}</p>}

      {!chartPoints.length ? (
        <p>Guarda tu primer check-in para comenzar a ver tu progreso.</p>
      ) : (
        <>
          <p style={{ fontWeight: 600 }}>
            Promedio: {average.toFixed(1)} / 10
          </p>
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Gráfico de línea con la evolución emocional"
            style={{ width: '100%', maxHeight: '260px', background: '#fff', borderRadius: '12px' }}
          >
            {[1, 4, 7, 10].map((score) => {
              const y = bottom - ((score - 1) / 9) * plotHeight;
              return (
                <g key={score}>
                  <line x1={left} x2={right} y1={y} y2={y} stroke="#e6edf4" />
                  <text x="2" y={y + 4} fontSize="12" fill="#53657a">{score}</text>
                </g>
              );
            })}
            {linePoints && <polyline points={linePoints} fill="none" stroke="#4d9a8b" strokeWidth="3" />}
            {positions.map((point) => (
              <g key={`${point.date}-${point.escala}`}>
                <circle cx={point.x} cy={point.y} r="5" fill="#4d9a8b">
                  <title>{`${point.label}: ${point.escala}/10 ${point.emoji}`}</title>
                </circle>
                <text x={point.x} y={bottom + 18} textAnchor="middle" fontSize="11" fill="#53657a">
                  {point.label}
                </text>
              </g>
            ))}
          </svg>
          <div style={{ display: 'grid', gap: '0.5rem', marginTop: '1rem' }}>
            {[...chartPoints].reverse().map((point) => (
              <div key={`${point.date}-${point.escala}`} style={{ display: 'flex', gap: '0.75rem', alignItems: 'baseline' }}>
                <strong>{point.emoji} {point.escala}/10</strong>
                <span>{point.label}</span>
                {point.nota && <span style={{ color: '#53657a' }}>{point.nota}</span>}
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

const sampleCandidates = Array.from({ length: 10 }, (_, index) => ({
  id: `cuidador-${index + 1}`,
  nombre: `Cuidador de prueba ${index + 1}`,
  enfermedadPrincipal: index < 8 ? 'Alzheimer' : 'Diabetes',
  faseCuidado: index < 8 ? 'avanzado' : 'inicial',
  edad: 38 + index * 2,
  ubicacion: index < 8 ? 'Madrid' : 'Barcelona',
  disponibilidadHoraria: {
    monday: ['18:00-20:00'],
    wednesday: ['18:00-20:00'],
  },
  idioma: 'es',
  urgencia: index === 0 ? 9 : 5,
}));

function MatchingSimulator() {
  const [candidatesJson, setCandidatesJson] = useState(JSON.stringify(sampleCandidates, null, 2));
  const [minSize, setMinSize] = useState('6');
  const [maxSize, setMaxSize] = useState('8');
  const [threshold, setThreshold] = useState('60');
  const [priority, setPriority] = useState('compatibility');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [isRunning, setIsRunning] = useState(false);

  async function handleSimulation(event) {
    event.preventDefault();
    setError('');

    let candidates;
    try {
      candidates = JSON.parse(candidatesJson);
    } catch {
      setError('Los datos de prueba no son JSON válido.');
      return;
    }

    if (!Array.isArray(candidates) || candidates.length === 0) {
      setError('Introduce un array JSON con al menos un cuidador candidato.');
      return;
    }

    const config = {
      minSize: Number(minSize),
      maxSize: Number(maxSize),
      threshold: Number(threshold),
      priority,
    };
    if (
      !Number.isInteger(config.minSize) ||
      !Number.isInteger(config.maxSize) ||
      config.minSize < 1 ||
      config.maxSize < config.minSize ||
      !Number.isFinite(config.threshold) ||
      config.threshold < 0 ||
      config.threshold > 100
    ) {
      setError('Revisa los parámetros: tamaño mínimo/máximo y umbral entre 0 y 100.');
      return;
    }

    setIsRunning(true);
    try {
      const response = await fetch(`${apiUrl}/api/v1/matching/generate-circles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ candidates, config }),
      });
      const body = await response.json();
      if (!response.ok) {
        throw new Error(body.error || 'No se pudo ejecutar el matching.');
      }
      setResult(body.data);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsRunning(false);
    }
  }

  return (
    <main
      style={{
        fontFamily: 'sans-serif',
        padding: '2rem',
        color: '#1f2d3d',
        maxWidth: '1100px',
        margin: '0 auto',
      }}
    >
      <a href="/">← Volver a Círculos de Cuidado</a>
      <h1>Simulador de matching</h1>
      <p>
        Prueba el algoritmo de generación de círculos con datos de ejemplo o con tus propios
        perfiles.
      </p>

      <form onSubmit={handleSimulation} style={{ display: 'grid', gap: '1.25rem' }}>
        <label style={{ display: 'grid', gap: '0.5rem' }}>
          Candidatos (JSON)
          <textarea
            aria-label="Candidatos (JSON)"
            value={candidatesJson}
            onChange={(event) => setCandidatesJson(event.target.value)}
            rows={18}
            spellCheck={false}
            style={{
              fontFamily: 'monospace',
              padding: '0.75rem',
              border: '1px solid #cbd5e1',
              borderRadius: '8px',
            }}
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
          <label>
            Tamaño mínimo{' '}
            <input
              type="number"
              min="1"
              value={minSize}
              onChange={(event) => setMinSize(event.target.value)}
            />
          </label>
          <label>
            Tamaño máximo{' '}
            <input
              type="number"
              min="1"
              value={maxSize}
              onChange={(event) => setMaxSize(event.target.value)}
            />
          </label>
          <label>
            Umbral de compatibilidad (0–100){' '}
            <input
              type="number"
              min="0"
              max="100"
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
            />
          </label>
          <label>
            Prioridad{' '}
            <select value={priority} onChange={(event) => setPriority(event.target.value)}>
              <option value="compatibility">Compatibilidad</option>
              <option value="urgency">Urgencia</option>
            </select>
          </label>
        </div>

        <div>
          <button type="submit" disabled={isRunning}>
            {isRunning ? 'Ejecutando…' : 'Ejecutar matching'}
          </button>
        </div>
      </form>

      {error && <p role="alert">{error}</p>}

      {result && (
        <section aria-labelledby="matching-results-title" style={{ marginTop: '2rem' }}>
          <h2 id="matching-results-title">Resultados</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.5rem' }}>
            <StatCard label="Candidatos" value={result.metrics.totalCandidates} />
            <StatCard
              label="Círculos generados"
              value={result.metrics.circlesGenerated}
              tone="#edf9f0"
            />
            <StatCard
              label="Compatibilidad media"
              value={`${result.metrics.averageCompatibility}%`}
              tone="#fff5de"
            />
            <StatCard
              label="Tasa de asignación"
              value={`${result.metrics.assignmentRate}%`}
              tone="#f5ebff"
            />
            <StatCard
              label="Asignación urgente"
              value={`${result.metrics.urgentAssignmentRate}%`}
            />
          </div>

          <h3>Círculos</h3>
          {result.circles.length ? (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {result.circles.map((circle) => (
                <article
                  key={circle.id}
                  style={{
                    background: '#f7fafd',
                    border: '1px solid #dfe9f5',
                    borderRadius: '12px',
                    padding: '1rem',
                  }}
                >
                  <h4 style={{ marginTop: 0 }}>
                    {circle.id} · {circle.members.length} miembros · {circle.averageCompatibility}%
                    de compatibilidad
                  </h4>
                  <ul>
                    {circle.members.map((member) => (
                      <li key={member.id}>
                        {member.nombre || member.name || member.id || member.userId} —{' '}
                        {member.enfermedadPrincipal || 'Sin diagnóstico'},{' '}
                        {member.ubicacion || 'ubicación no indicada'}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          ) : (
            <p>No se generaron círculos con estos candidatos y parámetros.</p>
          )}

          <h3>Lista de espera ({result.waitlist.length})</h3>
          {result.waitlist.length ? (
            <ul>
              {result.waitlist.map((candidate) => (
                <li key={candidate.id}>
                  {candidate.nombre || candidate.name || candidate.id || candidate.userId}
                </li>
              ))}
            </ul>
          ) : (
            <p>Todos los candidatos fueron asignados.</p>
          )}
        </section>
      )}
    </main>
  );
}

function StatCard({ label, value, tone = '#e7f2ff' }) {
  return (
    <div
      style={{
        background: tone,
        border: '1px solid #d7e6ff',
        borderRadius: '12px',
        padding: '1rem',
        minWidth: '160px',
      }}
    >
      <div style={{ color: '#3d4d65', fontSize: '0.75rem', textTransform: 'uppercase' }}>
        {label}
      </div>
      <div style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '0.5rem' }}>{value}</div>
    </div>
  );
}

function getWeekDates(anchorDate = new Date(), weekOffset = 0) {
  const start = new Date(anchorDate);
  start.setHours(0, 0, 0, 0);
  const dayOfWeek = start.getDay();
  const difference = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  start.setDate(start.getDate() + difference + weekOffset * 7);

  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function formatDateTime(dateString, options = {}) {
  return new Intl.DateTimeFormat('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    ...options,
  }).format(new Date(dateString));
}

function formatReminder(reminderMinutes) {
  if (reminderMinutes === 1440) {
    return '24 horas antes';
  }
  if (reminderMinutes === 60) {
    return '1 hora antes';
  }
  return 'Sin recordatorio';
}

function toLocalDateTimeInput(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
}

function parseTopics(value) {
  if (!value) {
    return [];
  }

  return value
    .split(/[\n,;]+/)
    .map((topic) => topic.trim())
    .filter(Boolean);
}

function SessionAgenda() {
  const [sessions, setSessions] = useState([]);
  const [circles, setCircles] = useState([]);
  const [weekOffset, setWeekOffset] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({
    circleId: '',
    titulo: '',
    fechaProgramada: toLocalDateTimeInput(new Date(Date.now() + 60 * 60 * 1000)),
    duracionMinutos: '60',
    tipo: 'video',
    reminderMinutes: '1440',
    notas: '',
    temasTratados: '',
    grabacionConsent: false,
    grabacionUrl: '',
  });

  useEffect(() => {
    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      setError('Inicia sesión para consultar la agenda de tus círculos.');
      setIsLoading(false);
      return;
    }

    let active = true;
    Promise.all([
      authenticatedRequest('/api/v1/users/me', accessToken),
      authenticatedRequest('/api/v1/circles', accessToken),
      authenticatedRequest('/api/v1/circle-members', accessToken),
      authenticatedRequest('/api/v1/sessions', accessToken),
    ])
      .then(([user, allCircles, members, scheduledSessions]) => {
        if (!active) {
          return;
        }

        const memberCircleIds = new Set(
          members
            .filter((member) => member.usuarioId === user.id && member.estado === 'activo')
            .map((member) => member.circleId)
        );
        const availableCircles =
          user.rol === 'admin'
            ? allCircles
            : allCircles.filter((circle) => memberCircleIds.has(circle.id));
        setCircles(availableCircles);
        setSessions(scheduledSessions);
        setForm((current) => ({
          ...current,
          circleId: availableCircles[0]?.id || '',
        }));
        setError('');
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError.message);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const weekDates = getWeekDates(new Date(), weekOffset);
  const scheduleByDay = weekDates.map((day) => ({
    date: day,
    sessions: sessions
      .filter((session) => {
        const sessionDate = new Date(session.fechaProgramada);
        return (
          sessionDate.getFullYear() === day.getFullYear() &&
          sessionDate.getMonth() === day.getMonth() &&
          sessionDate.getDate() === day.getDate()
        );
      })
      .sort((a, b) => new Date(a.fechaProgramada) - new Date(b.fechaProgramada)),
  }));
  const visibleWeekSessions = scheduleByDay.flatMap(({ sessions: daySessions }) => daySessions);
  const nextSession = sessions
    .filter((session) => new Date(session.fechaProgramada) >= new Date())
    .sort((a, b) => new Date(a.fechaProgramada) - new Date(b.fechaProgramada))[0];
  const circleNames = new Map(circles.map((circle) => [circle.id, circle.nombre]));
  const weekLabel = new Intl.DateTimeFormat('es-ES', {
    day: 'numeric',
    month: 'long',
  }).formatRange(weekDates[0], weekDates[6]);
  const circleHistory =
    sessions
      .filter((session) => session.circleId === form.circleId)
      .filter((session) => new Date(session.fechaProgramada) <= new Date())
      .sort((a, b) => new Date(b.fechaProgramada) - new Date(a.fechaProgramada)) || [];

  async function handleCreateSession(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setIsSaving(true);
    try {
      const accessToken = localStorage.getItem('accessToken');
      const created = await authenticatedRequest('/api/v1/sessions', accessToken, {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          fechaProgramada: new Date(form.fechaProgramada).toISOString(),
          duracionMinutos: Number(form.duracionMinutos),
          reminderMinutes: Number(form.reminderMinutes),
          temasTratados: parseTopics(form.temasTratados),
          grabacionConsent: Boolean(form.grabacionConsent),
          grabacionUrl: form.grabacionUrl.trim(),
        }),
      });
      setSessions((current) => [...current, created]);
      setIsFormOpen(false);
      setMessage('La sesión quedó agendada correctamente.');
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving(false);
    }
  }

  function openScheduledSession(session) {
    const roomName = `session-${session.id}`;
    window.location.assign(
      `/sala?room=${encodeURIComponent(roomName)}&session=${encodeURIComponent(session.id)}`
    );
  }

  return (
    <main
      style={{
        fontFamily: 'sans-serif',
        padding: '2rem',
        color: '#1f2d3d',
        background: '#f4f8fb',
        minHeight: '100vh',
      }}
    >
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <div>
            <a href="/" style={{ color: '#355c7d', textDecoration: 'none' }}>← Volver</a>
            <h1 style={{ margin: '0.75rem 0 0.35rem' }}>Agenda de sesiones</h1>
            <p style={{ margin: 0, color: '#54657a' }}>Calendario semanal con recordatorios</p>
          </div>
          <button
            type="button"
            onClick={() => setIsFormOpen((open) => !open)}
            disabled={!circles.length}
            style={{
              padding: '0.7rem 1rem',
              borderRadius: '10px',
              border: '1px solid #c7d3e3',
              background: '#fff',
            }}
          >
            {isFormOpen ? 'Cancelar' : '+ Añadir sesión'}
          </button>
        </div>

        {error && <p role="alert" style={{ color: '#a12b35' }}>{error}</p>}
        {message && <p role="status">{message}</p>}
        {isLoading && <p role="status">Cargando agenda…</p>}
        {!isLoading && !error && !circles.length && (
          <p role="status">Aún no perteneces a ningún círculo con sesiones.</p>
        )}

        {isFormOpen && (
          <form
            onSubmit={handleCreateSession}
            style={{
              background: '#fff',
              border: '1px solid #dfeaf4',
              borderRadius: '18px',
              padding: '1.25rem',
              marginTop: '1.5rem',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: '1rem',
            }}
          >
            <label style={{ display: 'grid', gap: '0.35rem' }}>
              Círculo
              <select
                required
                value={form.circleId}
                onChange={(event) => setForm({ ...form, circleId: event.target.value })}
              >
                {circles.map((circle) => (
                  <option key={circle.id} value={circle.id}>{circle.nombre}</option>
                ))}
              </select>
            </label>
            <label style={{ display: 'grid', gap: '0.35rem' }}>
              Título
              <input
                required
                maxLength={120}
                value={form.titulo}
                onChange={(event) => setForm({ ...form, titulo: event.target.value })}
              />
            </label>
            <label style={{ display: 'grid', gap: '0.35rem' }}>
              Fecha y hora
              <input
                required
                type="datetime-local"
                value={form.fechaProgramada}
                onChange={(event) =>
                  setForm({ ...form, fechaProgramada: event.target.value })
                }
              />
            </label>
            <label style={{ display: 'grid', gap: '0.35rem' }}>
              Duración (minutos)
              <input
                required
                type="number"
                min="1"
                max="240"
                value={form.duracionMinutos}
                onChange={(event) =>
                  setForm({ ...form, duracionMinutos: event.target.value })
                }
              />
            </label>
            <label style={{ display: 'grid', gap: '0.35rem' }}>
              Tipo
              <select
                value={form.tipo}
                onChange={(event) => setForm({ ...form, tipo: event.target.value })}
              >
                <option value="video">Video</option>
                <option value="chat">Chat</option>
                <option value="mixta">Mixta</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: '0.35rem' }}>
              Recordatorio
              <select
                value={form.reminderMinutes}
                onChange={(event) =>
                  setForm({ ...form, reminderMinutes: event.target.value })
                }
              >
                <option value="1440">24 horas antes</option>
                <option value="60">1 hora antes</option>
                <option value="0">Sin recordatorio</option>
              </select>
            </label>
            <label style={{ display: 'grid', gap: '0.35rem', gridColumn: '1 / -1' }}>
              Temas tratados
              <textarea
                rows={3}
                value={form.temasTratados}
                onChange={(event) => setForm({ ...form, temasTratados: event.target.value })}
                placeholder="Ej: duelo, rutina, apoyo emocional"
              />
            </label>
            <label style={{ display: 'grid', gap: '0.35rem', gridColumn: '1 / -1' }}>
              Notas de la sesión
              <textarea
                rows={3}
                value={form.notas}
                onChange={(event) => setForm({ ...form, notas: event.target.value })}
                placeholder="Resumen, acuerdos y próximos pasos..."
              />
            </label>
            <label style={{ display: 'grid', gap: '0.35rem' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  checked={form.grabacionConsent}
                  onChange={(event) =>
                    setForm({ ...form, grabacionConsent: event.target.checked })
                  }
                />
                Consentimiento para grabación
              </span>
            </label>
            <label style={{ display: 'grid', gap: '0.35rem' }}>
              Enlace de grabación
              <input
                type="url"
                value={form.grabacionUrl}
                onChange={(event) => setForm({ ...form, grabacionUrl: event.target.value })}
                placeholder="https://..."
                disabled={!form.grabacionConsent}
              />
            </label>
            <div style={{ alignSelf: 'end' }}>
              <button type="submit" disabled={isSaving}>
                {isSaving ? 'Guardando…' : 'Guardar sesión'}
              </button>
            </div>
          </form>
        )}

        <section
          style={{
            background: '#fff',
            borderRadius: '18px',
            border: '1px solid #dfeaf4',
            padding: '1.5rem',
            marginTop: '1.5rem',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '1rem',
          }}
        >
          <StatCard
            label="Próxima sesión"
            value={nextSession ? formatDateTime(nextSession.fechaProgramada) : 'Sin sesión'}
            tone="#edf9f0"
          />
          <StatCard label="Sesiones esta semana" value={visibleWeekSessions.length} tone="#e7f2ff" />
          <StatCard
            label="Recordatorios configurados"
            value={visibleWeekSessions.filter((session) => session.reminderMinutes > 0).length}
            tone="#fff5de"
          />
        </section>

        <section
          style={{
            marginTop: '2rem',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 2.2fr) minmax(260px, 0.9fr)',
            gap: '1.5rem',
          }}
        >
          <div
            style={{
              background: '#fff',
              borderRadius: '18px',
              border: '1px solid #dfeaf4',
              padding: '1.25rem',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem',
                flexWrap: 'wrap',
              }}
            >
              <h2 style={{ marginTop: 0 }}>Semana del {weekLabel}</h2>
              <div>
                <button type="button" onClick={() => setWeekOffset((offset) => offset - 1)}>
                  Semana anterior
                </button>{' '}
                <button type="button" onClick={() => setWeekOffset(0)}>Esta semana</button>{' '}
                <button type="button" onClick={() => setWeekOffset((offset) => offset + 1)}>
                  Semana siguiente
                </button>
              </div>
            </div>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(120px, 1fr))',
                gap: '0.75rem',
                overflowX: 'auto',
              }}
            >
              {scheduleByDay.map(({ date, sessions }) => (
                <div
                  key={date.toISOString()}
                  style={{
                    background: '#f7fafd',
                    border: '1px solid #dfeaf4',
                    borderRadius: '12px',
                    minHeight: '220px',
                    padding: '0.75rem',
                  }}
                >
                  <div style={{ fontWeight: 700, marginBottom: '0.75rem' }}>
                    {new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(date)}
                    <div style={{ color: '#5f7287', fontSize: '0.82rem' }}>
                      {new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' }).format(date)}
                    </div>
                  </div>
                  <div style={{ display: 'grid', gap: '0.6rem' }}>
                    {sessions.length ? (
                      sessions.map((session) => (
                        <article
                          key={session.id}
                          style={{
                            background: '#fff',
                            borderLeft:
                              session.tipo === 'video'
                                ? '4px solid #5b8def'
                                : session.tipo === 'chat'
                                  ? '4px solid #3fc28a'
                                  : '4px solid #f0b34a',
                            borderRadius: '10px',
                            padding: '0.7rem',
                            boxShadow: '0 1px 2px rgba(16,24,40,0.05)',
                          }}
                        >
                          <div style={{ fontWeight: 700, lineHeight: 1.4 }}>{session.titulo}</div>
                          <div style={{ color: '#53657a', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                            {circleNames.get(session.circleId) || 'Círculo'}
                          </div>
                          <div style={{ marginTop: '0.35rem', fontSize: '0.76rem', color: '#495c72' }}>
                            {new Intl.DateTimeFormat('es-ES', {
                              hour: '2-digit',
                              minute: '2-digit',
                            }).format(new Date(session.fechaProgramada))} · {session.duracionMinutos} min
                          </div>
                          {session.tipo !== 'chat' && (
                            <button
                              type="button"
                              onClick={() => openScheduledSession(session)}
                              style={{ marginTop: '0.6rem' }}
                            >
                              Entrar a la sala
                            </button>
                          )}
                        </article>
                      ))
                    ) : (
                      <div style={{ fontSize: '0.8rem', color: '#72829a' }}>Sin sesiones</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <aside
            style={{
              background: '#fff',
              borderRadius: '18px',
              border: '1px solid #dfeaf4',
              padding: '1.25rem',
            }}
          >
            <h2 style={{ marginTop: 0 }}>Recordatorios</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.9rem' }}>
              {visibleWeekSessions
                .filter((session) => session.reminderMinutes > 0)
                .map((session) => (
                  <li
                    key={session.id}
                    style={{
                      background: '#f7fafd',
                      border: '1px solid #dfeaf4',
                      borderRadius: '12px',
                      padding: '0.85rem',
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{session.titulo}</div>
                    <div style={{ color: '#53657a', fontSize: '0.85rem', marginTop: '0.2rem' }}>
                      {formatReminder(session.reminderMinutes)} ·{' '}
                      {formatDateTime(session.fechaProgramada)}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#5b6b7f', marginTop: '0.4rem' }}>
                      {circleNames.get(session.circleId) || 'Círculo'}
                    </div>
                  </li>
                ))}
              {!visibleWeekSessions.some((session) => session.reminderMinutes > 0) && (
                <li style={{ color: '#72829a' }}>No hay recordatorios para esta semana.</li>
              )}
            </ul>

            <div style={{ marginTop: '1.5rem' }}>
              <h2 style={{ marginTop: 0 }}>Historial por círculo</h2>
              {circleHistory.length ? (
                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.9rem' }}>
                  {circleHistory.map((session) => (
                    <li
                      key={session.id}
                      style={{
                        background: '#f7fafd',
                        border: '1px solid #dfeaf4',
                        borderRadius: '12px',
                        padding: '0.85rem',
                      }}
                    >
                      <div style={{ fontWeight: 700 }}>{session.titulo}</div>
                      <div style={{ color: '#53657a', fontSize: '0.8rem', marginTop: '0.2rem' }}>
                        {formatDateTime(session.fechaProgramada)}
                      </div>
                      {session.temasTratados?.length ? (
                        <div style={{ marginTop: '0.5rem', fontSize: '0.8rem', color: '#485d73' }}>
                          <strong>Temas:</strong> {session.temasTratados.join(', ')}
                        </div>
                      ) : null}
                      {session.notas ? (
                        <div style={{ marginTop: '0.5rem', color: '#53657a', fontSize: '0.8rem' }}>
                          <strong>Notas:</strong> {session.notas}
                        </div>
                      ) : null}
                      {session.grabacionConsent && session.grabacionUrl ? (
                        <div style={{ marginTop: '0.5rem' }}>
                          <a href={session.grabacionUrl} target="_blank" rel="noreferrer">
                            Ver grabación
                          </a>
                        </div>
                      ) : (
                        <div style={{ marginTop: '0.5rem', fontSize: '0.78rem', color: '#72829a' }}>
                          Grabación no autorizada o sin enlace.
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p style={{ margin: 0, color: '#72829a' }}>
                  No hay historial para este círculo todavía. Las notas y grabaciones se mostrará aquí
                  cuando se registren.
                </p>
              )}
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}

function App() {
  const [oauthError, setOauthError] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(() =>
    Boolean(localStorage.getItem('accessToken'))
  );
  const [currentUser, setCurrentUser] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [invitationsError, setInvitationsError] = useState('');
  const [invitationActionId, setInvitationActionId] = useState('');
  const [invitationMessage, setInvitationMessage] = useState('');
  const [queueProcessMessage, setQueueProcessMessage] = useState('');
  const [queueProcessError, setQueueProcessError] = useState('');
  const [isProcessingQueue, setIsProcessingQueue] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordConfirmation, setNewPasswordConfirmation] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const [resetError, setResetError] = useState('');
  const [dashboard, setDashboard] = useState(null);
  const [dashboardError, setDashboardError] = useState('');

  useEffect(() => {
    const oauthParams = new URLSearchParams(window.location.hash.slice(1));
    const accessToken = oauthParams.get('accessToken');
    const refreshToken = oauthParams.get('refreshToken');
    const error = new URLSearchParams(window.location.search).get('error');
    const token = new URLSearchParams(window.location.search).get('token');

    if (token) {
      setResetToken(token);
    }

    if (accessToken && refreshToken) {
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      setIsAuthenticated(true);
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    if (error) {
      setOauthError(error);
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    fetchAdminDashboard()
      .then((data) => setDashboard(data))
      .catch((error) => setDashboardError(error.message));
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setCurrentUser(null);
      localStorage.removeItem('currentUser');
      setInvitations([]);
      return;
    }

    const accessToken = localStorage.getItem('accessToken');
    if (!accessToken) {
      setIsAuthenticated(false);
      return;
    }

    let active = true;
    authenticatedRequest('/api/v1/users/me', accessToken)
      .then((user) => {
        if (active) {
          setCurrentUser(user);
          localStorage.setItem('currentUser', JSON.stringify(user));
        }
      })
      .catch((error) => {
        if (active) {
          setInvitationsError(error.message);
        }
      });

    fetchCircleInvitations(accessToken)
      .then((data) => {
        if (active) {
          setInvitations(data);
          setInvitationsError('');
        }
      })
      .catch((error) => {
        if (active) {
          setInvitationsError(error.message);
        }
      });

    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  async function handleInvitationResponse(memberId, response) {
    setInvitationActionId(memberId);
    setInvitationMessage('');
    setInvitationsError('');
    try {
      const accessToken = localStorage.getItem('accessToken');
      await authenticatedRequest(`/api/v1/circle-invitations/${memberId}/respond`, accessToken, {
        method: 'POST',
        body: JSON.stringify({ response }),
      });
      setInvitationMessage(
        response === 'accepted'
          ? 'Has aceptado la invitación al círculo.'
          : 'Has rechazado la invitación.'
      );
      setInvitations(await fetchCircleInvitations(accessToken));
    } catch (error) {
      setInvitationsError(error.message);
    } finally {
      setInvitationActionId('');
    }
  }

  async function handleQueueProcessing() {
    setIsProcessingQueue(true);
    setQueueProcessMessage('');
    setQueueProcessError('');
    try {
      const accessToken = localStorage.getItem('accessToken');
      const result = await authenticatedRequest('/api/v1/waiting-queue/process', accessToken, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setQueueProcessMessage(
        `Se crearon ${result.circlesGenerated} círculos y se enviaron ${result.processedCount} invitaciones.`
      );
      setDashboard(await fetchAdminDashboard());
    } catch (error) {
      setQueueProcessError(error.message);
    } finally {
      setIsProcessingQueue(false);
    }
  }

  function openJitsiRoom() {
    const roomName = buildJitsiRoomName();
    window.location.assign(`/sala?room=${encodeURIComponent(roomName)}`);
  }

  async function handleRequestReset(event) {
    event.preventDefault();
    setResetError('');
    setResetMessage('');
    try {
      const result = await requestPasswordReset(resetEmail);
      setResetMessage(result.message);
    } catch (error) {
      setResetError(error.message);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setResetError('');
    setResetMessage('');
    try {
      await resetPassword(resetToken, newPassword, newPasswordConfirmation);
      setResetMessage('Tu contraseña se actualizó correctamente. Ya puedes iniciar sesión.');
      setNewPassword('');
      setNewPasswordConfirmation('');
    } catch (error) {
      setResetError(error.message);
    }
  }

  return (
    <main style={{ fontFamily: 'sans-serif', padding: '2rem', color: '#1f2d3d' }}>
      <h1>Círculos de Cuidado</h1>
      <p>Una base monorepo preparada para crecer con propósito.</p>
      <button type="button" onClick={() => window.location.assign('/agenda')}>
        Ver agenda de sesiones
      </button>
      <button type="button" onClick={() => window.location.assign('/respiro')}>
        Hacer un ritual de respiro
      </button>
      {oauthError && <p role="alert">No se pudo iniciar sesión: {oauthError}</p>}
      {isAuthenticated && <p role="status">Sesión iniciada correctamente.</p>}
      <DailyCheckInWidget currentUser={currentUser} />
      <BurnoutSignalsView />
      <ProfessionalResourcesView />
      <AchievementsView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <SharedDiaryView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <RapidSupportView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <PublicStoriesView />
      <WeeklyQuestionView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <ResourceLibraryView />
      <DailyTipWidget
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <MentoringView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <NewsletterView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <PushNotificationsView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <NotificationPreferencesView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <DoNotDisturbView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <EmpathicNudgeView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <FacilitatorDashboardView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <FacilitatorTrainingView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <FacilitatorSupervisionView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <FacilitatorRatingView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <ImpactReportView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <WeeklySummaryView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <WellbeingDashboardView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />
      <CheckInHistoryView
        currentUser={currentUser}
        isAuthenticated={isAuthenticated}
      />

      {isAuthenticated && (
        <section
          aria-labelledby="circle-invitations-title"
          style={{
            margin: '2rem 0',
            padding: '1.5rem',
            background: '#f7fafd',
            borderRadius: '16px',
          }}
        >
          <h2 id="circle-invitations-title">Invitaciones a círculos</h2>
          {invitationsError && <p role="alert">{invitationsError}</p>}
          {invitationMessage && <p role="status">{invitationMessage}</p>}
          {!invitations.length && !invitationsError ? (
            <p>No tienes invitaciones.</p>
          ) : (
            invitations.map((invitation) => (
              <article
                key={invitation.id}
                style={{
                  background: '#fff',
                  border: '1px solid #dfe9f5',
                  borderRadius: '12px',
                  padding: '1rem',
                  marginBottom: '1rem',
                }}
              >
                <h3>
                  {invitation.circle?.nombre || invitation.circleName || 'Círculo de cuidado'}
                </h3>
                <p>{invitation.mensaje}</p>
                {invitation.member?.estado === 'invitado' && (
                  <>
                    <button
                      type="button"
                      disabled={invitationActionId === invitation.member.id}
                      onClick={() => handleInvitationResponse(invitation.member.id, 'accepted')}
                    >
                      Aceptar invitación
                    </button>{' '}
                    <button
                      type="button"
                      disabled={invitationActionId === invitation.member.id}
                      onClick={() => handleInvitationResponse(invitation.member.id, 'rejected')}
                    >
                      Rechazar
                    </button>
                  </>
                )}
                {invitation.member?.estado === 'activo' && <p>Invitación aceptada.</p>}
                {invitation.member?.estado === 'salido' && <p>Invitación rechazada.</p>}
              </article>
            ))
          )}
        </section>
      )}

      <section
        aria-labelledby="admin-dashboard-title"
        style={{ margin: '2rem 0', padding: '1.5rem', background: '#f7fafd', borderRadius: '16px' }}
      >
        <h2 id="admin-dashboard-title">Panel de administración de círculos</h2>
        {currentUser?.rol === 'admin' && (
          <div style={{ marginBottom: '1rem' }}>
            <button type="button" onClick={handleQueueProcessing} disabled={isProcessingQueue}>
              {isProcessingQueue ? 'Procesando cola…' : 'Crear círculos e invitar cuidadores'}
            </button>
            {queueProcessMessage && <p role="status">{queueProcessMessage}</p>}
            {queueProcessError && <p role="alert">{queueProcessError}</p>}
          </div>
        )}
        {dashboardError ? (
          <p role="alert">{dashboardError}</p>
        ) : dashboard ? (
          <>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
              <StatCard label="Círculos activos" value={dashboard.stats.activeCircles} />
              <StatCard label="Miembros" value={dashboard.stats.membersCount} tone="#edf9f0" />
              <StatCard
                label="Facilitadores"
                value={dashboard.stats.facilitatorsCount}
                tone="#fff5de"
              />
              <StatCard
                label="Intervenciones"
                value={dashboard.stats.interventionsCount}
                tone="#f5ebff"
              />
              <StatCard
                label="Alertas de abandono"
                value={dashboard.stats.abandonmentAlertsCount ?? 0}
                tone="#ffe6e6"
              />
              <StatCard
                label="Alertas de riesgo"
                value={dashboard.stats.riskAlertsCount ?? 0}
                tone="#fff0de"
              />
            </div>
            {dashboard.alerts?.abandonment?.length ? (
              <div style={{ marginTop: '1.5rem', display: 'grid', gap: '0.9rem' }}>
                <h3 style={{ margin: 0 }}>Alertas de abandono</h3>
                {dashboard.alerts.abandonment.map((alert) => (
                  <article
                    key={alert.id}
                    style={{
                      background: '#fff',
                      border: '1px solid #f7cfcf',
                      borderRadius: '12px',
                      padding: '1rem',
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{alert.circleName}</div>
                    <div style={{ marginTop: '0.35rem', color: '#53657a' }}>
                      {alert.memberId} ha faltado a {alert.consecutiveMisses} sesiones seguidas.
                    </div>
                    <div style={{ marginTop: '0.25rem', color: '#53657a', fontSize: '0.8rem' }}>
                      Facilitador: {alert.facilitadorUsuarioId || 'Sin asignar'}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p style={{ marginTop: '1.25rem', color: '#72829a' }}>
                No hay alertas de abandono pendientes.
              </p>
            )}
            {dashboard.alerts?.risk?.length ? (
              <div style={{ marginTop: '1.5rem', display: 'grid', gap: '0.9rem' }}>
                <h3 style={{ margin: 0 }}>Alertas de riesgo emocional</h3>
                {dashboard.alerts.risk.map((alert) => (
                  <article
                    key={alert.id}
                    style={{
                      background: '#fff',
                      border: '1px solid #efb9b9',
                      borderRadius: '12px',
                      padding: '1rem',
                    }}
                  >
                    <div style={{ fontWeight: 700 }}>{alert.circleName}</div>
                    <div style={{ marginTop: '0.35rem', color: '#53657a' }}>
                      {alert.memberId} registró tres check-ins seguidos por debajo de 4.
                    </div>
                    <div style={{ marginTop: '0.25rem', color: '#53657a', fontSize: '0.8rem' }}>
                      Facilitador: {alert.facilitadorUsuarioId || 'Sin asignar'}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p style={{ marginTop: '1.25rem', color: '#72829a' }}>
                No hay alertas de riesgo emocional pendientes.
              </p>
            )}
            <div style={{ display: 'grid', gap: '1rem' }}>
              {dashboard.circles.map((circle) => (
                <article
                  key={circle.id}
                  style={{
                    background: '#fff',
                    borderRadius: '12px',
                    border: '1px solid #dfe9f5',
                    padding: '1rem',
                  }}
                >
                  <h3 style={{ margin: '0 0 0.5rem' }}>{circle.nombre}</h3>
                  <p style={{ margin: '0.25rem 0' }}>
                    <strong>Tema:</strong> {circle.tema}
                  </p>
                  <p style={{ margin: '0.25rem 0' }}>
                    <strong>Estado:</strong> {circle.estado}
                  </p>
                  <p style={{ margin: '0.25rem 0' }}>
                    <strong>Miembros:</strong> {circle.memberCount} / {circle.capacidadMaxima}
                  </p>
                  <p style={{ margin: '0.25rem 0' }}>
                    <strong>Facilitador:</strong>{' '}
                    {circle.facilitator ? circle.facilitator.usuarioId : 'Sin asignar'}
                  </p>
                  <p style={{ margin: '0.25rem 0' }}>
                    <strong>Intervenciones:</strong> {circle.interventionCount}
                  </p>
                </article>
              ))}
            </div>
          </>
        ) : (
          <p>Cargando panel de administración…</p>
        )}
      </section>

      <section aria-labelledby="video-room-title">
        <h2 id="video-room-title">Sala de videollamada</h2>
        <p>
          Crea una sala Jitsi con enlace único y compártelo con las personas de tu círculo.
        </p>
        <button type="button" onClick={openJitsiRoom}>
          Abrir sala de video
        </button>
      </section>

      <section aria-labelledby="social-login-title">
        <h2 id="social-login-title">Iniciar sesión</h2>
        <button type="button" onClick={() => startOAuth('google')}>
          Continuar con Google
        </button>{' '}
        <button type="button" onClick={() => startOAuth('github')}>
          Continuar con GitHub
        </button>
      </section>
      <section aria-labelledby="password-reset-title">
        <h2 id="password-reset-title">Recuperar contraseña</h2>
        <form onSubmit={handleRequestReset}>
          <label>
            Email
            <input
              type="email"
              value={resetEmail}
              onChange={(event) => setResetEmail(event.target.value)}
              required
            />
          </label>{' '}
          <button type="submit">Enviar instrucciones</button>
        </form>
        {resetToken && (
          <form onSubmit={handleResetPassword}>
            <label>
              Nueva contraseña
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                minLength={8}
                required
              />
            </label>{' '}
            <label>
              Confirmar contraseña
              <input
                type="password"
                value={newPasswordConfirmation}
                onChange={(event) => setNewPasswordConfirmation(event.target.value)}
                minLength={8}
                required
              />
            </label>{' '}
            <button type="submit">Cambiar contraseña</button>
          </form>
        )}
        {resetMessage && <p role="status">{resetMessage}</p>}
        {resetError && <p role="alert">{resetError}</p>}
      </section>
    </main>
  );
}

const isJitsiRoute =
  window.location.pathname === '/sala' ||
  window.location.pathname === '/video' ||
  window.location.pathname === '/sala/' ||
  window.location.pathname === '/video/';

const isAgendaRoute =
  window.location.pathname === '/agenda' ||
  window.location.pathname === '/agenda/';
const isBreathingRitualRoute =
  window.location.pathname === '/respiro' ||
  window.location.pathname === '/respiro/';

const RootApp =
  window.location.pathname === '/dev/matching'
    ? MatchingSimulator
    : isBreathingRitualRoute
      ? BreathingRitual
    : isJitsiRoute
      ? JitsiRoom
      : isAgendaRoute
        ? SessionAgenda
        : App;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RootApp />
  </React.StrictMode>
);
