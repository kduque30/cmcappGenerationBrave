import { FormControl } from '@angular/forms';
import {
  ATTENDANCE_CODE_PATTERN,
  MIN_SEARCH_LENGTH,
  attendanceCodeValidator,
  minNormalizedSearchLengthValidator,
  normalizeSearchTerm,
} from '../../data/check-in-validators';

describe('check-in-validators', () => {
  describe('constants', () => {
    it('exports the expected search minimum length and attendance code pattern', () => {
      expect(MIN_SEARCH_LENGTH).toBe(3);
      expect(ATTENDANCE_CODE_PATTERN).toEqual(/^[A-Za-z0-9]{1,8}$/);
    });
  });

  describe('normalizeSearchTerm', () => {
    it.each([
      ['', ''],
      ['   ', ''],
      ['  Ana  ', 'Ana'],
      ['Sofía', 'Sofia'],
      ['José', 'Jose'],
      ['áé', 'ae'],
      ['á\u0301e\u0301', 'ae'],
      ['a\u0301b\u0301c\u0301', 'abc'],
    ])('normalizes %j to %j', (input, expected) => {
      expect(normalizeSearchTerm(input)).toBe(expected);
    });
  });

  describe('minNormalizedSearchLengthValidator', () => {
    it.each([
      ['', 0],
      ['   ', 0],
      ['So', 2],
      ['  So  ', 2],
      ['áé', 2],
      ['á\u0301e\u0301', 2],
    ])('rejects %j with actualLength %i', (value, actualLength) => {
      const control = new FormControl(value, minNormalizedSearchLengthValidator());

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({
        minNormalizedSearchLength: { requiredLength: MIN_SEARCH_LENGTH, actualLength },
      });
    });

    it.each(['Sof', 'Sofía', 'José', '  Ana  ', 'a\u0301b\u0301c\u0301'])('accepts %j', (value) => {
      const control = new FormControl(value, minNormalizedSearchLengthValidator());

      expect(control.valid).toBe(true);
      expect(control.errors).toBeNull();
    });

    it.each([null, undefined])('treats %p as empty and rejects it', (value) => {
      const control = new FormControl<string | null | undefined>(
        value,
        minNormalizedSearchLengthValidator(),
      );

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({
        minNormalizedSearchLength: { requiredLength: MIN_SEARCH_LENGTH, actualLength: 0 },
      });
    });

    it('supports a custom minimum normalized length', () => {
      const control = new FormControl('  áéí  ', minNormalizedSearchLengthValidator(4));

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({
        minNormalizedSearchLength: { requiredLength: 4, actualLength: 3 },
      });

      control.setValue('  áéíó  ');
      expect(control.valid).toBe(true);
      expect(control.errors).toBeNull();
    });

    it('counts Unicode code points accurately after removing combining marks', () => {
      const control = new FormControl('😀😀', minNormalizedSearchLengthValidator(3));

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({
        minNormalizedSearchLength: { requiredLength: 3, actualLength: 2 },
      });
    });
  });

  describe('attendanceCodeValidator', () => {
    it.each(['A', 'a12', 'Ab12Cd34', '12345678', 'ABCDEFGH'])('accepts valid code %j', (value) => {
      const control = new FormControl(value, attendanceCodeValidator);

      expect(control.valid).toBe(true);
      expect(control.errors).toBeNull();
    });

    it.each(['', '   ', 'A12 ', 'A-12', 'Á12', '123456789'])('rejects invalid code %j', (value) => {
      const control = new FormControl(value, attendanceCodeValidator);

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({ attendanceCode: true });
    });

    it.each([null, undefined])('rejects %p as invalid code', (value) => {
      const control = new FormControl<string | null | undefined>(value, attendanceCodeValidator);

      expect(control.valid).toBe(false);
      expect(control.errors).toEqual({ attendanceCode: true });
    });
  });
});
