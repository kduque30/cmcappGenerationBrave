import {
  formatAge,
  formatAttendanceState,
  formatCalendarDate,
  formatName,
  formatPanamaDateTime,
  formatPanamaTime,
} from './attendance-formatters';

describe('formatName', () => {
  it('une nombres y apellidos sin espacios exteriores ni componentes vacíos', () => {
    expect(formatName(' Ana ', null, ' Pérez ', '  ')).toBe('Ana Pérez');
    expect(formatName('Ana', 'María', 'Pérez', 'Díaz')).toBe('Ana María Pérez Díaz');
    expect(formatName(null, undefined, '', ' ')).toBe('—');
  });
});

describe('formatAge', () => {
  it.each([
    [0, '0 años'],
    [1, '1 año'],
    [2, '2 años'],
    [-1, '—'],
    [1.5, '—'],
    [NaN, '—'],
    [Infinity, '—'],
    [Number.MAX_SAFE_INTEGER + 1, '—'],
    [null, '—'],
    [undefined, '—'],
  ])('formatea %s como %s', (age, expected) => {
    expect(formatAge(age)).toBe(expected);
  });
});

describe('formatCalendarDate', () => {
  it('conserva la fecha calendario, incluso en los límites del día', () => {
    expect(formatCalendarDate('2025-01-01')).toBe('01/01/2025');
    expect(formatCalendarDate('2024-02-29')).toBe('02/29/2024');
  });

  it.each([null, undefined, '', '2023-02-29', '2024-04-31', '0000-01-01', '2025-01-01T00:00:00Z'])(
    'rechaza fechas inválidas o instantes: %s',
    (value) => expect(formatCalendarDate(value)).toBe('—'),
  );
});

describe('formato de instantes de Panamá', () => {
  it('convierte UTC y desplazamientos, incluidos cambios de fecha', () => {
    expect(formatPanamaDateTime('2025-01-01T04:30:00Z')).toBe('12/31/24, 23:30');
    expect(formatPanamaTime('2025-01-01T04:30:00Z')).toBe('23:30');
    expect(formatPanamaTime('2025-01-01T12:15:00+02:00')).toBe('05:15');
    expect(formatPanamaTime('2025-01-01T05:00:00.123Z')).toBe('00:00');
    expect(formatPanamaDateTime('2025-01-01T00:30:00+02:00')).toBe('12/31/24, 17:30');
    expect(formatPanamaTime('2025-01-01T23:30:00-02:00')).toBe('20:30');
  });

  it('acepta el separador t y el sufijo z minúsculos de RFC 3339', () => {
    expect(formatPanamaDateTime('2025-01-01t04:30:00z')).toBe('12/31/24, 23:30');
    expect(formatPanamaTime('2025-01-01t04:30:00z')).toBe('23:30');
  });

  it('admite segundos intercalares anunciados y aplica el offset antes de validarlos', () => {
    const leapSecondVariants = [
      '2016-12-31T23:59:60Z',
      '2016-12-31T18:59:60-05:00',
      '2017-01-01T00:59:60+01:00',
    ];
    for (const value of leapSecondVariants) {
      expect(formatPanamaDateTime(value)).toBe('12/31/16, 18:59');
      expect(formatPanamaTime(value)).toBe('18:59');
    }
    expect(formatPanamaTime('2016-12-31T23:59:60.987654Z')).toBe('18:59');
  });

  it('acepta fracciones variables y trunca sin redondear a otro minuto', () => {
    expect(formatPanamaTime('2025-01-01T04:30:00.1Z')).toBe('23:30');
    expect(formatPanamaTime('2025-01-01T04:30:00.123456789Z')).toBe('23:30');
    expect(formatPanamaTime('2025-01-01T04:59:59.999999999Z')).toBe('23:59');
  });

  it.each([
    null,
    undefined,
    '',
    '2025-01-01',
    '2025-01-01T12:00:00',
    '2025-02-29T12:00:00Z',
    '2025-01-01T24:00:00Z',
    '2025-01-01T12:60:00Z',
    '2025-01-01T12:00:61Z',
    '2025-01-01T12:00:00.Z',
    '2025-01-01T12:00:00+24:00',
    '2025-01-01T12:00:00+01:60',
    '2017-01-01T23:59:60Z',
    '2016-12-31T23:59:60+01:00',
    '2017-01-01T00:59:60Z',
  ])('rechaza un instante inválido o sin zona: %s', (value) => {
    expect(formatPanamaDateTime(value)).toBe('—');
    expect(formatPanamaTime(value)).toBe('—');
  });
});

describe('formatAttendanceState', () => {
  it('solo presenta estados explícitos, sin interpretar el booleano de búsqueda', () => {
    expect(formatAttendanceState('inClass')).toBe('En aula');
    expect(formatAttendanceState('checkedOut')).toBe('Retirado');
    expect(formatAttendanceState('unknown')).toBe('Estado desconocido');
    expect(formatAttendanceState(null)).toBe('Estado desconocido');
    expect(formatAttendanceState(undefined)).toBe('Estado desconocido');
  });
});
