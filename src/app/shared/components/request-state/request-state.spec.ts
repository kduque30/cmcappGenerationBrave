import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RequestState, RequestStateValue } from './request-state';

describe('RequestState', () => {
  let fixture: ComponentFixture<RequestState>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RequestState] }).compileComponents();
    fixture = TestBed.createComponent(RequestState);
  });

  it.each<{ state: RequestStateValue; message: string; spinner: boolean; retry: boolean }>([
    { state: 'loading', message: 'Cargando información', spinner: true, retry: false },
    { state: 'empty', message: 'No hay resultados', spinner: false, retry: false },
    { state: 'error', message: 'No se pudo confirmar el resultado', spinner: false, retry: true },
    { state: 'offline', message: 'Sin conexión', spinner: false, retry: true },
  ])('muestra el estado accesible $state', async ({ state, message, spinner, retry }) => {
    fixture.componentRef.setInput('state', state);
    await fixture.whenStable();

    const root: HTMLElement = fixture.nativeElement;
    const status = root.querySelector('[role="status"]');
    expect(status?.textContent).toContain(message);
    expect(status?.getAttribute('aria-live')).toBe('polite');
    expect(!!root.querySelector('ion-spinner')).toBe(spinner);
    expect(!!root.querySelector('ion-button')).toBe(retry);
  });

  it.each<RequestStateValue>(['error', 'offline'])(
    'emite retry al solicitar reintento en %s',
    async (state) => {
      fixture.componentRef.setInput('state', state);
      await fixture.whenStable();
      const onRetry = jest.fn();
      fixture.componentInstance.retry.subscribe(onRetry);

      const button: HTMLElement = fixture.nativeElement.querySelector('ion-button');
      button.click();

      expect(onRetry).toHaveBeenCalledTimes(1);
    },
  );

  it('actualiza el contenido cuando cambia el estado', async () => {
    fixture.componentRef.setInput('state', 'loading');
    await fixture.whenStable();
    fixture.componentRef.setInput('state', 'empty');
    await fixture.whenStable();

    const root: HTMLElement = fixture.nativeElement;
    expect(root.textContent).toContain('No hay resultados');
    expect(root.querySelector('ion-spinner')).toBeNull();
  });
});
