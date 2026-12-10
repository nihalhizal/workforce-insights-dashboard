/**
 * The in-memory dataset every metric is computed from. People are plain objects; the
 * per-person-per-month absence figures and the survey responses are typed arrays, which keeps
 * ~200k monthly records compact and fast to scan.
 */
import type {
  DepartmentId,
  EmploymentTypeId,
  ExitType,
  LevelId,
  LocationId,
} from '../../shared/dimensions.ts';
import { monthCount, monthRange, type MonthKey } from '../../shared/months.ts';
import { monthEnd, monthStart, weekdaysBetween, type Day } from './calendar.ts';

export interface Employee {
  department: DepartmentId;
  location: LocationId;
  level: LevelId;
  employmentType: EmploymentTypeId;
  /** First day of employment. */
  hireDay: Day;
  /** First day no longer employed; `null` while still employed. */
  exitDay: Day | null;
  exitType: ExitType | null;
  /** When the requisition this person was hired through was opened; `null` if unknown. */
  requisitionOpenedDay: Day | null;
}

export interface SurveyResponses {
  /** Index into `Dataset.months` of the survey wave. */
  month: Uint16Array;
  /** Index into `Dataset.employees`. */
  employee: Uint32Array;
  /** 0–10. */
  score: Uint8Array;
}

export interface Dataset {
  /** Every month covered by the data, oldest first. */
  months: readonly MonthKey[];
  employees: readonly Employee[];
  /**
   * Scheduled and absent working days, indexed `employee * months.length + monthIndex`.
   * A working month never has more than 23 weekdays, so a byte is enough.
   */
  scheduledDays: Uint8Array;
  absentDays: Uint8Array;
  surveys: SurveyResponses;
}

/** Part-time employees are scheduled for this share of the weekdays they are employed. */
export const PART_TIME_FACTOR = 0.6;

export function isEmployedOn(employee: Employee, day: Day): boolean {
  return employee.hireDay <= day && (employee.exitDay === null || day < employee.exitDay);
}

/** Weekdays a person is scheduled to work in a month, following the metric dictionary. */
export function scheduledDaysInMonth(employee: Employee, month: MonthKey): number {
  const first = Math.max(monthStart(month), employee.hireDay);
  const last =
    employee.exitDay === null ? monthEnd(month) : Math.min(monthEnd(month), employee.exitDay - 1);
  const weekdays = weekdaysBetween(first, last);
  return employee.employmentType === 'part-time'
    ? Math.round(weekdays * PART_TIME_FACTOR)
    : weekdays;
}

export interface DatasetInput {
  from: MonthKey;
  to: MonthKey;
  employees: readonly Employee[];
}

/**
 * Builds a dataset with scheduled days filled in and no absence or survey responses. The
 * generator and the tests both start from here, so scheduled days have one definition.
 */
export function createDataset({ from, to, employees }: DatasetInput): Dataset {
  const months = monthRange(from, to);
  const size = employees.length * monthCount(from, to);
  const scheduledDays = new Uint8Array(size);
  employees.forEach((employee, e) => {
    months.forEach((month, m) => {
      scheduledDays[e * months.length + m] = scheduledDaysInMonth(employee, month);
    });
  });
  return {
    months,
    employees,
    scheduledDays,
    absentDays: new Uint8Array(size),
    surveys: {
      month: new Uint16Array(0),
      employee: new Uint32Array(0),
      score: new Uint8Array(0),
    },
  };
}
