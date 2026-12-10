export const NOTIFICATION_CATEGORIES = [
  { id: 'sessions', label: 'Sesiones' },
  { id: 'checkins', label: 'Check-ins' },
  { id: 'messages', label: 'Mensajes' },
  { id: 'wellbeing', label: 'Alertas de bienestar' },
  { id: 'newsletter', label: 'Newsletter' },
];

export const NOTIFICATION_FREQUENCIES = [
  { value: 'inmediata', label: 'Inmediata' },
  { value: 'diaria', label: 'Diaria' },
  { value: 'semanal', label: 'Semanal' },
  { value: 'nunca', label: 'Nunca' },
];

export function normalizeNotificationPreferences(preferences = {}) {
  const frequency =
    NOTIFICATION_FREQUENCIES.some((item) => item.value === preferences.frequency)
      ? preferences.frequency
      : 'diaria';
  const push = {};
  const email = {};
  for (const category of NOTIFICATION_CATEGORIES) {
    push[category.id] =
      typeof preferences.push?.[category.id] === 'boolean'
        ? preferences.push[category.id]
        : true;
    email[category.id] =
      typeof preferences.email?.[category.id] === 'boolean'
        ? preferences.email[category.id]
        : true;
  }
  return { push, email, frequency };
}
