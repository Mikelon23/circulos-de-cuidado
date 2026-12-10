export function normalizeDndTime(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new Error('La hora debe tener formato HH:mm.');
  }
  return value;
}

export function isDoNotDisturbActive(settings, reference = new Date()) {
  if (!settings?.enabled) return false;
  const date = new Date(reference);
  if (Number.isNaN(date.getTime())) return false;
  const start = settings.startTime;
  const end = settings.endTime;
  if (!start || !end) return false;
  const [startHour, startMinute] = start.split(':').map(Number);
  const [endHour, endMinute] = end.split(':').map(Number);
  const minutes = date.getHours() * 60 + date.getMinutes();
  const startMinutes = startHour * 60 + startMinute;
  const endMinutes = endHour * 60 + endMinute;
  if (startMinutes === endMinutes) return true;
  if (startMinutes < endMinutes) {
    return minutes >= startMinutes && minutes < endMinutes;
  }
  return minutes >= startMinutes || minutes < endMinutes;
}
