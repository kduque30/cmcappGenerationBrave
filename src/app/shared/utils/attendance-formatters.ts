/** Valores ausentes o inválidos no se presentan como datos conocidos. */
const MISSING = '—';

/** Une únicamente los componentes de nombre proporcionados; no identifica personas. */
export function formatName(
  firstName: string | null | undefined,
  middleName: string | null | undefined,
  lastName: string | null | undefined,
  secondLastName: string | null | undefined,
): string {
  return (
    [firstName, middleName, lastName, secondLastName]
      .filter((part): part is string => typeof part === 'string')
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' ') || MISSING
  );
}

/** Presenta una edad en años enteros recibida del backend, sin calcularla. */
export function formatAge(age: number | null | undefined): string {
  if (typeof age !== 'number' || !Number.isSafeInteger(age) || age < 0) {
    return MISSING;
  }
  return `${age} ${age === 1 ? 'año' : 'años'}`;
}

function isCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

/** Fecha calendario YYYY-MM-DD, sin conversión a la zona horaria del dispositivo. */
export function formatCalendarDate(value: string | null | undefined): string {
  const match = typeof value === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(value) : null;
  if (!match) return MISSING;
  const [, y, m, d] = match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  if (!isCalendarDate(year, month, day)) return MISSING;
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return new Intl.DateTimeFormat('es-PA', {
    timeZone: 'UTC',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

// Inserciones UTC positivas conocidas hasta el anuncio de 2016-12-31. RFC 3339
// requiere contrastar :60 con los anuncios; no basta con que sea fin de mes.
const LEAP_SECOND_UTC_DATES = new Set([
  '1972-06-30',
  '1972-12-31',
  '1973-12-31',
  '1974-12-31',
  '1975-12-31',
  '1976-12-31',
  '1977-12-31',
  '1978-12-31',
  '1979-12-31',
  '1981-06-30',
  '1982-06-30',
  '1983-06-30',
  '1985-06-30',
  '1987-12-31',
  '1989-12-31',
  '1990-12-31',
  '1992-06-30',
  '1993-06-30',
  '1994-06-30',
  '1995-12-31',
  '1997-06-30',
  '1998-12-31',
  '2005-12-31',
  '2008-12-31',
  '2012-06-30',
  '2015-06-30',
  '2016-12-31',
]);

// Solo se aceptan instantes RFC 3339 con zona explícita y calendario validado.
function parseInstant(value: string | null | undefined): Date | null {
  const match =
    typeof value === 'string'
      ? /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?([Zz]|([+-])(\d{2}):(\d{2}))$/.exec(
          value,
        )
      : null;
  if (!match) return null;
  const [, y, m, d, h, min, s, fraction, , offsetSign, offsetHours, offsetMinutes] =
    match;
  const year = Number(y);
  const month = Number(m);
  const day = Number(d);
  const hour = Number(h);
  const minute = Number(min);
  const second = Number(s);
  const offsetHour = Number(offsetHours ?? 0);
  const offsetMinute = Number(offsetMinutes ?? 0);
  if (
    !isCalendarDate(year, month, day) ||
    hour > 23 ||
    minute > 59 ||
    second > 60 ||
    offsetHour > 23 ||
    offsetMinute > 59
  ) {
    return null;
  }

  // RFC 3339 defines the numeric offset as local time minus UTC.
  const offset = (offsetHour * 60 + offsetMinute) * (offsetSign === '-' ? -1 : 1);
  // Date.UTC remaps years 00–99. Set the full year explicitly after starting
  // from epoch so the validated Gregorian components are not reinterpreted.
  const local = new Date(0);
  local.setUTCFullYear(year, month - 1, day);
  local.setUTCHours(hour, minute, Math.min(second, 59), 0);

  // Public formatters display minute precision only. Keep the first three
  // fractional digits (truncate, never round); finer precision cannot change
  // the displayed minute.
  const milliseconds = Number((fraction ?? '').slice(0, 3).padEnd(3, '0'));
  const instantMilliseconds = local.getTime() - offset * 60_000 + milliseconds;
  if (!Number.isFinite(instantMilliseconds)) return null;
  const instant = new Date(instantMilliseconds);
  if (Number.isNaN(instant.getTime())) return null;

  if (second === 60) {
    const utcYear = instant.getUTCFullYear();
    const utcDate = [
      String(utcYear).padStart(4, '0'),
      String(instant.getUTCMonth() + 1).padStart(2, '0'),
      String(instant.getUTCDate()).padStart(2, '0'),
    ].join('-');
    if (
      instant.getUTCHours() !== 23 ||
      instant.getUTCMinutes() !== 59 ||
      instant.getUTCSeconds() !== 59 ||
      !LEAP_SECOND_UTC_DATES.has(utcDate)
    ) {
      return null;
    }
  }
  return instant;
}

/** Instante ISO con zona explícita como fecha y hora en Panamá (es-PA, reloj de 24 horas). */
export function formatPanamaDateTime(value: string | null | undefined): string {
  const date = parseInstant(value);
  return date
    ? new Intl.DateTimeFormat('es-PA', {
        timeZone: 'America/Panama',
        dateStyle: 'short',
        timeStyle: 'short',
        hourCycle: 'h23',
      }).format(date)
    : MISSING;
}

/** Hora de un instante ISO con zona explícita, en Panamá (es-PA, reloj de 24 horas). */
export function formatPanamaTime(value: string | null | undefined): string {
  const date = parseInstant(value);
  return date
    ? new Intl.DateTimeFormat('es-PA', {
        timeZone: 'America/Panama',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).format(date)
    : MISSING;
}

/** Estado ya determinado por el consumidor con evidencia suficiente, no por el nombre. */
export type AttendanceDisplayState = 'inClass' | 'checkedOut' | 'unknown';

/**
 * Solo traduce un estado explícito; no confirma operaciones.
 * El `inClass=false` de búsqueda por sí solo corresponde a `unknown`.
 */
export function formatAttendanceState(state: AttendanceDisplayState | null | undefined): string {
  switch (state) {
    case 'inClass':
      return 'En aula';
    case 'checkedOut':
      return 'Retirado';
    default:
      return 'Estado desconocido';
  }
}
