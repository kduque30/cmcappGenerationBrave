import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { IonButton } from '@ionic/angular/ion-button';
import { IonSpinner } from '@ionic/angular/ion-spinner';

export type RequestStateValue = 'loading' | 'empty' | 'error' | 'offline';

@Component({
  selector: 'app-request-state',
  standalone: true,
  imports: [IonButton, IonSpinner],
  templateUrl: './request-state.html',
  styleUrl: './request-state.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RequestState {
  readonly state = input.required<RequestStateValue>();
  readonly retry = output<void>();
}
