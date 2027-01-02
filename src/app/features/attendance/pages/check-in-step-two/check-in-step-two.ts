import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { IonButton } from '@ionic/angular/ion-button';
import { IonButtons } from '@ionic/angular/ion-buttons';
import { IonContent } from '@ionic/angular/ion-content';
import { IonHeader } from '@ionic/angular/ion-header';
import { IonToolbar } from '@ionic/angular/ion-toolbar';
import { RequestState } from '@shared/components/request-state/request-state';
import { formatAge, formatAttendanceState, formatName } from '@shared/utils/attendance-formatters';
import { AttendanceFacade, CheckInEligibility } from '../../data/attendance.facade';

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const MISSING_VALUE = '—';

@Component({
  selector: 'app-check-in-step-two-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './check-in-step-two.html',
  styleUrl: './check-in-step-two.css',
  imports: [IonHeader, IonToolbar, IonButtons, IonButton, IonContent, RequestState],
})
export class CheckInStepTwoPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly attendanceFacade = inject(AttendanceFacade);

  private readonly _invalidChildId = signal(false);
  private readonly _childId = signal<string | null>(null);

  readonly invalidChildId = this._invalidChildId.asReadonly();
  readonly childId = this._childId.asReadonly();

  readonly selectedChild = this.attendanceFacade.selectedChild;
  readonly selectedChildEligibility = this.attendanceFacade.selectedChildEligibility;
  readonly selectedChildStatus = this.attendanceFacade.selectedChildStatus;
  readonly selectedChildError = this.attendanceFacade.selectedChildError;
  readonly dailyLoadFailed = this.attendanceFacade.dailyLoadFailed;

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

  constructor() {
    this.route.paramMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const rawId = params.get('childId')?.trim() ?? '';
      if (!UUID_PATTERN.test(rawId)) {
        this._childId.set(null);
        this._invalidChildId.set(true);
        return;
      }

      this._invalidChildId.set(false);
      this._childId.set(rawId);
      this.attendanceFacade.loadChildById(rawId);
    });
  }

  ionViewWillEnter(): void {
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

  onBackToSearch(): void {
    void this.router.navigateByUrl('/attendance/check-in');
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
