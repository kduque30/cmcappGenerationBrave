export interface DailyAttendanceEntry {
  childId: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  secondLastName: string | null;
  inClass: boolean;
  createdAt: string;
  checkedOutAt: string | null;
  pickupContactId: string | null;
}

export interface DailyAttendance {
  date: string;
  data: DailyAttendanceEntry[];
}

export interface CheckIn {
  action: 'checkIn';
  childId: string;
  attendanceCode: string;
  deliveryContactId: string;
}

export interface CheckOut {
  action: 'checkOut';
  childId: string;
  attendanceCode: string;
  pickupContactId: string;
}

export type SaveAttendanceRequest = CheckIn | CheckOut;

export interface Attendance {
  childId: string;
  classDate: string;
  attendanceCode: string;
  deliveryContactId: string | null;
  pickupContactId: string | null;
  inClass: boolean;
  createdAt: string;
  checkedOutAt: string | null;
}
