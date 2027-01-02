import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const MIN_SEARCH_LENGTH = 3;

export const ATTENDANCE_CODE_PATTERN = /^[A-Za-z0-9]{1,8}$/;

export function normalizeSearchTerm(value: string): string {
  return value.trim().normalize('NFD').replace(/\p{M}/gu, '');
}

export function minNormalizedSearchLengthValidator(min = MIN_SEARCH_LENGTH): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const rawValue = typeof control.value === 'string' ? control.value : '';
    const actualLength = Array.from(normalizeSearchTerm(rawValue)).length;

    return actualLength >= min
      ? null
      : { minNormalizedSearchLength: { requiredLength: min, actualLength } };
  };
}

export const attendanceCodeValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = typeof control.value === 'string' ? control.value : '';
  return ATTENDANCE_CODE_PATTERN.test(value) ? null : { attendanceCode: true };
};
