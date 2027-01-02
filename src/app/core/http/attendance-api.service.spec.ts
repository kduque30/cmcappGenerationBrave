import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Attendance, DailyAttendance, SaveAttendanceRequest } from '@shared/models/attendance';
import { API_BASE_URL } from '../config/api-base-url';
import { AttendanceApiService } from './attendance-api.service';

describe('AttendanceApiService', () => {
  const base = 'https://api.test/functions/v1';
  const childId = '00000000-0000-0000-0000-000000000101';
  const contactId = '00000000-0000-0000-0000-000000000201';
  let api: AttendanceApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: `${base}/` },
      ],
    });
    api = TestBed.inject(AttendanceApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('gets daily attendance for the requested date', () => {
    const response: DailyAttendance = {
      date: '2026-12-28',
      data: [
        {
          childId, firstName: 'Sofía', middleName: null, lastName: 'Morales',
          secondLastName: null, inClass: true, createdAt: '2026-12-28T13:00:00Z',
          checkedOutAt: null, pickupContactId: null,
        },
        {
          childId: '00000000-0000-0000-0000-000000000102', firstName: 'Mateo',
          middleName: null, lastName: 'Rivera', secondLastName: null, inClass: false,
          createdAt: '2026-12-28T13:15:00Z', checkedOutAt: '2026-12-28T15:00:00Z',
          pickupContactId: contactId,
        },
      ],
    };
    const next = jest.fn();
    api.getDailyAttendance(response.date).subscribe(next);
    const req = http.expectOne((request) => request.url === `${base}/daily-attendance`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual(['date']);
    expect(req.request.params.get('date')).toBe(response.date);
    expect(next).not.toHaveBeenCalled();
    req.flush(response);
    expect(next).toHaveBeenCalledWith(response);
  });

  it.each<SaveAttendanceRequest>([
    { action: 'checkIn', childId, attendanceCode: 'A12', deliveryContactId: contactId },
    { action: 'checkOut', childId, attendanceCode: 'A12', pickupContactId: contactId },
  ])('puts $action and emits the attendance returned by the server', (body) => {
    const response: Attendance = {
      childId, classDate: '2026-12-28', attendanceCode: 'A12',
      deliveryContactId: contactId,
      pickupContactId: body.action === 'checkOut' ? contactId : null,
      inClass: body.action === 'checkIn',
      createdAt: '2026-12-28T13:00:00Z',
      checkedOutAt: body.action === 'checkOut' ? '2026-12-28T15:00:00Z' : null,
    };
    const next = jest.fn();
    api.saveAttendance(body).subscribe(next);
    const req = http.expectOne(`${base}/save-attendance`);
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(body);
    expect(next).not.toHaveBeenCalled();
    req.flush(response);
    expect(next).toHaveBeenCalledWith(response);
  });

  it('propagates save failure without emitting success', () => {
    const next = jest.fn();
    const error = jest.fn();
    api.saveAttendance({
      action: 'checkIn', childId, attendanceCode: 'A12', deliveryContactId: contactId,
    }).subscribe({ next, error });
    http.expectOne(`${base}/save-attendance`)
      .flush({ error: 'Conflicto' }, { status: 409, statusText: 'Conflict' });
    expect(next).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ status: 409 }));
  });
});
