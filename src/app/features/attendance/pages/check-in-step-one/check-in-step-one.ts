import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonInput } from '@ionic/angular/ion-input';
import { IonSpinner } from '@ionic/angular/ion-spinner';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { RequestState } from '@shared/components/request-state/request-state';
import { ChildSearchContact } from '@shared/models/child-search';
import { formatAge, formatAttendanceState, formatName } from '@shared/utils/attendance-formatters';
import {
  AttendanceFacade,
  ChildSearchEntry,
  CheckInEligibility,
} from '../../data/attendance.facade';
import { MIN_SEARCH_LENGTH, minNormalizedSearchLengthValidator } from '../../data/check-in-validators';

@Component({
  selector: 'app-check-in-step-one-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './check-in-step-one.html',
  styleUrl: './check-in-step-one.css',
  imports: [
    ReactiveFormsModule,
    IonHeader,
    IonToolbar,
    IonButtons,
    IonButton,
    IonContent,
    IonInput,
    IonSpinner,
    RequestState,
  ],
})
export class CheckInStepOnePage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  private readonly facade = inject(AttendanceFacade);

  readonly searchForm = this.fb.group({
    search: ['', [minNormalizedSearchLengthValidator(MIN_SEARCH_LENGTH)]],
  });

  readonly searchQuery = this.facade.searchQuery;
  readonly searchResults = this.facade.searchResults;
  readonly total = this.facade.total;
  readonly hasMore = this.facade.hasMore;
  readonly searchStatus = this.facade.searchStatus;
  readonly searchError = this.facade.searchError;
  readonly loadingMore = this.facade.loadingMore;
  readonly dailyLoadFailed = this.facade.dailyLoadFailed;

  readonly isHighConfidenceMatch = computed(
    () =>
      this.searchStatus() === 'ready' &&
      this.total() === 1 &&
      this.searchResults().length === 1 &&
      this.searchResults()[0].eligibility === 'pending',
  );

  readonly isDisambiguationNeeded = computed(
    () => this.searchStatus() === 'ready' && this.total() > 1,
  );

  ionViewWillEnter(): void {
    const previousQuery = this.facade.searchQuery();
    if (previousQuery) {
      this.facade.searchChildren(previousQuery);
    }
  }

  onSearch(): void {
    if (this.searchForm.invalid) {
      this.searchForm.controls.search.markAsTouched();
      return;
    }

    this.facade.searchChildren(this.searchForm.controls.search.value);
  }

  onLoadMore(): void {
    this.facade.loadMoreResults();
  }

  onSelectChild(entry: ChildSearchEntry): void {
    if (entry.eligibility !== 'pending') {
      return;
    }

    void this.router.navigate(['/attendance/check-in', entry.child.id]);
  }

  onGoToRegister(): void {
    void this.router.navigateByUrl('/children/register');
  }

  onBack(): void {
    void this.router.navigateByUrl('/attendance');
  }

  canSelectChild(entry: ChildSearchEntry): boolean {
    return entry.eligibility === 'pending';
  }

  formatChildName(entry: ChildSearchEntry): string {
    return formatName(
      entry.child.firstName,
      entry.child.middleName,
      entry.child.lastName,
      entry.child.secondLastName,
    );
  }

  formatChildAge(entry: ChildSearchEntry): string {
    return formatAge(entry.child.age);
  }

  formatEligibility(eligibility: CheckInEligibility): string {
    if (eligibility === 'pending') {
      return 'Pendiente';
    }
    return formatAttendanceState(eligibility);
  }

  formatPrimaryContactName(entry: ChildSearchEntry): string {
    const contact = this.getPrimaryContact(entry);
    if (!contact) {
      return '—';
    }
    return formatName(
      contact.firstName,
      contact.middleName,
      contact.lastName,
      contact.secondLastName,
    );
  }

  formatChildInitials(entry: ChildSearchEntry): string {
    const first = entry.child.firstName.trim().charAt(0);
    const last = entry.child.lastName.trim().charAt(0);
    const initials = `${first}${last}`.toUpperCase();
    return initials || '?';
  }

  formatBlockedReason(eligibility: CheckInEligibility): string | null {
    switch (eligibility) {
      case 'inClass':
        return 'Ya ingresó hoy';
      case 'checkedOut':
        return 'Ya fue retirado hoy';
      case 'unknown':
        return 'No se pudo verificar el estado de hoy';
      default:
        return null;
    }
  }

  formatPrimaryContactRelationship(entry: ChildSearchEntry): string | null {
    const raw = this.getPrimaryContact(entry)?.relationship?.name;
    if (typeof raw !== 'string') {
      return null;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      return null;
    }
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  }

  hasPrimaryContactPhone(entry: ChildSearchEntry): boolean {
    const phone = this.getPrimaryContact(entry)?.phone;
    return typeof phone === 'string' && phone.trim().length > 0;
  }

  formatPrimaryContactPhone(entry: ChildSearchEntry): string {
    const phone = this.getPrimaryContact(entry)?.phone;
    return typeof phone === 'string' && phone.trim().length > 0 ? phone.trim() : '—';
  }

  private getPrimaryContact(entry: ChildSearchEntry): ChildSearchContact | null {
    if (entry.deliveryContactId) {
      const deliveryContact = entry.contacts.find(
        (contact) => contact.id === entry.deliveryContactId,
      );
      if (deliveryContact) {
        return deliveryContact;
      }
    }
    return entry.contacts[0] ?? null;
  }
}
