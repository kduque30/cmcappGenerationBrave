import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSelect } from '@ionic/angular/ion-select';
import { IonSelectOption } from '@ionic/angular/ion-select-option';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { RequestState } from '@shared/components/request-state/request-state';
import { ChildSearchContact } from '@shared/models/child-search';
import {
  formatAge,
  formatAttendanceState,
  formatName,
  formatPanamaTime,
} from '@shared/utils/attendance-formatters';
import {
  AttendanceFacade,
  CheckInEligibility,
  MAX_CHILD_CONTACTS,
} from '../../data/attendance.facade';

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MISSING_VALUE = '—';

const requiredTrimmedValidator: ValidatorFn = (
  control: AbstractControl,
): ValidationErrors | null => {
  const value = typeof control.value === 'string' ? control.value : '';
  return value.trim().length > 0 ? null : { requiredTrimmed: true };
};

@Component({
  selector: 'app-check-in-step-two-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './check-in-step-two.html',
  styleUrl: './check-in-step-two.css',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    RequestState,
  ],
})
export class CheckInStepTwoPage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly attendanceFacade = inject(AttendanceFacade);

  private hasEntered = false;

  private readonly _invalidChildId = signal(false);
  private readonly _childId = signal<string | null>(null);
  private readonly lastSubmittedContactName = signal<string | null>(null);

  readonly maxContacts = MAX_CHILD_CONTACTS;
  readonly mode = signal<'existing' | 'new'>('existing');
  readonly selectedContactId = signal<string | null>(null);

  readonly invalidChildId = this._invalidChildId.asReadonly();
  readonly childId = this._childId.asReadonly();

  readonly selectedChild = this.attendanceFacade.selectedChild;
  readonly selectedChildEligibility = this.attendanceFacade.selectedChildEligibility;
  readonly selectedChildStatus = this.attendanceFacade.selectedChildStatus;
  readonly selectedChildError = this.attendanceFacade.selectedChildError;
  readonly dailyLoadFailed = this.attendanceFacade.dailyLoadFailed;
  readonly relationshipTypes = this.attendanceFacade.relationshipTypes;
  readonly relationshipTypesStatus = this.attendanceFacade.relationshipTypesStatus;
  readonly checkInStatus = this.attendanceFacade.checkInStatus;
  readonly checkInError = this.attendanceFacade.checkInError;
  readonly confirmedAttendance = this.attendanceFacade.confirmedAttendance;
  readonly createContactStatus = this.attendanceFacade.createContactStatus;
  readonly createContactError = this.attendanceFacade.createContactError;
  readonly createdContactId = this.attendanceFacade.createdContactId;
  readonly recoveryContacts = this.attendanceFacade.recoveryContacts;
  readonly recoveryCheckFailed = this.attendanceFacade.recoveryCheckFailed;

  readonly childFullName = computed(() => {
    const child = this.selectedChild();
    if (!child) {
      return MISSING_VALUE;
    }
    return formatName(child.firstName, child.middleName, child.lastName, child.secondLastName);
  });

  readonly childInitials = computed(() => {
    const child = this.selectedChild();
    if (!child) {
      return '?';
    }
    const first = child.firstName.trim().charAt(0);
    const last = child.lastName.trim().charAt(0);
    return `${first}${last}`.toUpperCase() || '?';
  });

  readonly childFirstName = computed(() => this.formatField(this.selectedChild()?.firstName));
  readonly childMiddleName = computed(() => this.formatField(this.selectedChild()?.middleName));
  readonly childLastName = computed(() => this.formatField(this.selectedChild()?.lastName));
  readonly childSecondLastName = computed(() =>
    this.formatField(this.selectedChild()?.secondLastName),
  );
  readonly childAge = computed(() => formatAge(this.selectedChild()?.age));
  readonly childStatusLabel = computed(() =>
    this.formatEligibility(this.selectedChildEligibility()),
  );

  readonly childContacts = computed(() => this.selectedChild()?.contacts ?? []);
  readonly isContactLimitReached = computed(
    () => this.childContacts().length >= MAX_CHILD_CONTACTS,
  );
  readonly isEligibleForCheckIn = computed(() => this.selectedChildEligibility() === 'pending');
  readonly isBusy = computed(
    () =>
      this.checkInStatus() === 'submitting' ||
      this.createContactStatus() === 'submitting' ||
      this.createContactStatus() === 'checking',
  );
  readonly isCheckInSuccess = computed(
    () => this.checkInStatus() === 'success' && this.confirmedAttendance() !== null,
  );

  readonly blockedCheckInReason = computed(() => {
    switch (this.selectedChildEligibility()) {
      case 'inClass':
        return 'Este infante ya está en aula hoy. No se puede registrar un segundo ingreso.';
      case 'checkedOut':
        return 'Este infante ya fue retirado hoy. No se puede registrar un nuevo ingreso el mismo día.';
      case 'unknown':
        return 'No se pudo verificar el estado de asistencia de hoy. Reintenta antes de registrar el ingreso.';
      default:
        return null;
    }
  });

  readonly hasValidSelectedContact = computed(() => {
    const id = this.selectedContactId();
    if (!id) {
      return false;
    }
    return this.childContacts().some((contact) => contact.id === id) || id === this.createdContactId();
  });

  readonly canSubmitExistingCheckIn = computed(
    () => this.isEligibleForCheckIn() && this.hasValidSelectedContact() && !this.isBusy(),
  );

  readonly canOpenNewContactMode = computed(
    () => this.isEligibleForCheckIn() && !this.isContactLimitReached() && !this.isBusy(),
  );

  readonly canSubmitNewContact = computed(
    () =>
      this.isEligibleForCheckIn() &&
      !this.isContactLimitReached() &&
      !this.isBusy() &&
      this.createContactStatus() !== 'uncertain' &&
      this.relationshipTypesStatus() === 'ready' &&
      this.relationshipTypes().length > 0,
  );

  readonly confirmedCheckInTime = computed(() =>
    formatPanamaTime(this.confirmedAttendance()?.createdAt),
  );

  readonly confirmedDeliveryContactName = computed(() => {
    const deliveryContactId = this.confirmedAttendance()?.deliveryContactId;
    if (deliveryContactId) {
      const match =
        this.childContacts().find((contact) => contact.id === deliveryContactId) ??
        this.recoveryContacts().find((contact) => contact.id === deliveryContactId);
      if (match) {
        return this.formatContactName(match);
      }
    }
    return this.lastSubmittedContactName() ?? MISSING_VALUE;
  });

  readonly newContactForm = this.fb.group({
    firstName: ['', [requiredTrimmedValidator]],
    middleName: [''],
    lastName: ['', [requiredTrimmedValidator]],
    secondLastName: [''],
    phone: ['', [this.duplicatePhoneValidator()]],
    relationshipTypeId: new FormControl<number | null>(null, {
      validators: [Validators.required],
    }),
  });

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const rawId = params.get('childId')?.trim() ?? '';
      if (!UUID_PATTERN.test(rawId)) {
        const hadValidChild = this._childId() !== null;
        this._childId.set(null);
        this._invalidChildId.set(true);
        if (hadValidChild) {
          this.resetOperationState();
        }
        return;
      }

      const previousChildId = this._childId();
      const previousFacadeChildId = this.attendanceFacade.selectedChild()?.id ?? null;

      this._invalidChildId.set(false);
      this._childId.set(rawId);

      if (
        previousChildId !== rawId ||
        (previousFacadeChildId !== null && previousFacadeChildId !== rawId)
      ) {
        this.resetOperationState();
      }

      this.attendanceFacade.loadChildById(rawId);
      this.attendanceFacade.loadRelationshipTypes();
    });
  }

  ionViewWillEnter(): void {
    if (!this.hasEntered) {
      this.hasEntered = true;
      return;
    }

    const currentChildId = this._childId();
    if (!this._invalidChildId() && currentChildId !== null) {
      this.attendanceFacade.loadChildById(currentChildId);
    }
  }

  onRetry(): void {
    const currentChildId = this._childId();
    if (!this._invalidChildId() && currentChildId !== null) {
      this.attendanceFacade.loadChildById(currentChildId);
    }
  }

  onRetryRelationshipTypes(): void {
    this.attendanceFacade.loadRelationshipTypes(true);
  }

  onSelectExistingMode(): void {
    if (this.isBusy()) {
      return;
    }
    this.mode.set('existing');
  }

  onSelectNewMode(): void {
    if (!this.canOpenNewContactMode()) {
      return;
    }
    this.mode.set('new');
    if (this.relationshipTypesStatus() === 'idle') {
      this.attendanceFacade.loadRelationshipTypes();
    }
  }

  onSelectContact(contactId: string): void {
    if (!this.isEligibleForCheckIn() || this.isBusy()) {
      return;
    }
    this.selectedContactId.set(contactId);
    this.lastSubmittedContactName.set(null);
  }

  onConfirmCheckIn(): void {
    const currentChildId = this._childId();
    const contactId = this.selectedContactId();
    if (!currentChildId || !contactId || !this.canSubmitExistingCheckIn()) {
      return;
    }

    const matched = this.childContacts().find((contact) => contact.id === contactId);
    if (matched) {
      this.lastSubmittedContactName.set(this.formatContactName(matched));
    }

    this.attendanceFacade.submitCheckIn(currentChildId, contactId);
  }

  onSubmitNewContact(): void {
    const currentChildId = this._childId();
    if (!currentChildId || !this.canSubmitNewContact()) {
      return;
    }

    this.newContactForm.controls.phone.updateValueAndValidity({ emitEvent: false });
    if (this.newContactForm.invalid) {
      this.newContactForm.markAllAsTouched();
      return;
    }

    const raw = this.newContactForm.getRawValue();
    const firstName = raw.firstName.trim();
    const middleName = raw.middleName.trim() || null;
    const lastName = raw.lastName.trim();
    const secondLastName = raw.secondLastName.trim() || null;
    const phone = raw.phone.trim() || null;
    const relationshipTypeId = raw.relationshipTypeId;

    if (relationshipTypeId === null) {
      this.newContactForm.controls.relationshipTypeId.markAsTouched();
      return;
    }

    this.lastSubmittedContactName.set(
      formatName(firstName, middleName, lastName, secondLastName),
    );

    this.attendanceFacade.createContact(
      {
        childId: currentChildId,
        firstName,
        middleName,
        lastName,
        secondLastName,
        phone,
        relationshipTypeId,
      },
      this.buildCreateContactSuccessHandler(currentChildId),
    );
  }

  onUseRecoveryContact(contact: ChildSearchContact): void {
    const currentChildId = this._childId();
    if (!currentChildId || !this.isEligibleForCheckIn() || this.isBusy()) {
      return;
    }

    this.attendanceFacade.dismissUncertainContact();
    this.selectedContactId.set(contact.id);
    this.lastSubmittedContactName.set(this.formatContactName(contact));
    this.mode.set('existing');
    this.attendanceFacade.submitCheckIn(currentChildId, contact.id);
  }

  onRetryUncertainContact(): void {
    const currentChildId = this._childId();
    if (!currentChildId || !this.isEligibleForCheckIn() || this.isBusy()) {
      return;
    }

    const raw = this.newContactForm.getRawValue();
    this.lastSubmittedContactName.set(
      formatName(raw.firstName, raw.middleName || null, raw.lastName, raw.secondLastName || null),
    );

    this.attendanceFacade.confirmManualRetryCreateContact(
      this.buildCreateContactSuccessHandler(currentChildId),
    );
  }

  onDismissUncertainContact(): void {
    if (this.isBusy()) {
      return;
    }
    this.attendanceFacade.dismissUncertainContact();
  }

  onBackToSearch(): void {
    void this.router.navigateByUrl('/attendance/check-in');
  }

  onGoToControlDoor(): void {
    void this.router.navigateByUrl('/attendance');
  }

  formatContactName(contact: ChildSearchContact): string {
    return formatName(
      contact.firstName,
      contact.middleName,
      contact.lastName,
      contact.secondLastName,
    );
  }

  formatPhone(phone: string | null | undefined): string {
    return this.formatField(phone);
  }

  hasControlError(controlName: 'firstName' | 'lastName' | 'phone' | 'relationshipTypeId'): boolean {
    const control = this.newContactForm.controls[controlName];
    return control.touched && control.invalid;
  }

  private buildCreateContactSuccessHandler(childId: string): (contactId: string) => void {
    return (contactId: string) => {
      this.selectedContactId.set(contactId);
      this.mode.set('existing');
      this.resetNewContactForm();
      this.attendanceFacade.submitCheckIn(childId, contactId);
    };
  }

  private resetOperationState(): void {
    this.attendanceFacade.resetCheckInState();
    this.attendanceFacade.resetCreateContactState();
    this.selectedContactId.set(null);
    this.lastSubmittedContactName.set(null);
    this.mode.set('existing');
    this.resetNewContactForm();
  }

  private resetNewContactForm(): void {
    this.newContactForm.reset({
      firstName: '',
      middleName: '',
      lastName: '',
      secondLastName: '',
      phone: '',
      relationshipTypeId: null,
    });
  }

  private duplicatePhoneValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const trimmedPhone = typeof control.value === 'string' ? control.value.trim() : '';
      if (!trimmedPhone) {
        return null;
      }

      const duplicated = this.childContacts().some(
        (contact) => typeof contact.phone === 'string' && contact.phone.trim() === trimmedPhone,
      );
      return duplicated ? { duplicatePhone: true } : null;
    };
  }

  private formatEligibility(eligibility: CheckInEligibility): string {
    if (eligibility === 'pending') {
      return 'Pendiente';
    }
    return formatAttendanceState(eligibility);
  }

  private formatField(value: string | null | undefined): string {
    if (typeof value !== 'string') {
      return MISSING_VALUE;
    }
    const trimmed = value.trim();
    return trimmed || MISSING_VALUE;
  }
}
