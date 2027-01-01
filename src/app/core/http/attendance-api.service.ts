import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Attendance, DailyAttendance, SaveAttendanceRequest } from '@shared/models/attendance';
import { API_BASE_URL } from '../config/api-base-url';

@Injectable({ providedIn: 'root' })
export class AttendanceApiService {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_BASE_URL).replace(/\/+$/, '');

  getDailyAttendance(date: string): Observable<DailyAttendance> {
    const params = new HttpParams().set('date', date);
    return this.http.get<DailyAttendance>(`${this.base}/daily-attendance`, { params });
  }

  saveAttendance(request: SaveAttendanceRequest): Observable<Attendance> {
    return this.http.put<Attendance>(`${this.base}/save-attendance`, request);
  }
}
