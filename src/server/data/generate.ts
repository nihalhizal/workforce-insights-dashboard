/**
 * Generates the synthetic dataset for Kestrel Works, a fictional software company.
 *
 * The simulation runs month by month: people leave with a monthly probability that depends on
 * their department, level, location, tenure and the season; departments then hire to backfill
 * leavers and to grow towards a target size. A hiring freeze from April to September 2025
 * gives the trend lines a story worth exploring. Absence and survey answers are drawn per
 * person, with lasting individual differences.
 *
 * Everything comes from one seed, so the output is identical on every run and every machine.
 */
import {
  DEPARTMENT_IDS,
  type DepartmentId,
  type EmploymentTypeId,
  type LevelId,
  type LocationId,
} from '../../shared/dimensions.ts';
import { monthOfYear, monthOrdinal, monthRange, type MonthKey } from '../../shared/months.ts';
import { DAYS_PER_YEAR, monthEnd, monthStart, weekday, type Day } from './calendar.ts';
import { createDataset, isEmployedOn, type Dataset, type Employee } from './dataset.ts';
import { Random } from './random.ts';

export const DATA_FROM: MonthKey = '2023-12';
export const DATA_TO: MonthKey = '2026-11';
export const DEFAULT_SEED = 20_261_130;

const INITIAL_HEADCOUNT = 4650;
const FREEZE_FROM = monthOrdinal('2025-04');
const FREEZE_TO = monthOrdinal('2025-09');

interface DepartmentProfile {
  /** Share of the initial headcount. */
  share: number;
  /** Target growth per year. */
  growth: number;
  /** Annual attrition rates before level, location and tenure effects. */
  voluntary: number;
  involuntary: number;
  /** Median days from opening a requisition to the hire. */
  timeToFill: number;
  /** Monthly probability of a scheduled day being an absence, before seasonality. */
  absence: number;
  /** Shift of the latent survey score. */
  engagement: number;
}

const DEPARTMENTS: Record<DepartmentId, DepartmentProfile> = {
  engineering: {
    share: 0.3,
    growth: 0.08,
    voluntary: 0.095,
    involuntary: 0.02,
    timeToFill: 47,
    absence: 0.024,
    engagement: 0.25,
  },
  product: {
    share: 0.07,
    growth: 0.07,
    voluntary: 0.1,
    involuntary: 0.02,
    timeToFill: 44,
    absence: 0.023,
    engagement: 0.35,
  },
  design: {
    share: 0.05,
    growth: 0.05,
    voluntary: 0.105,
    involuntary: 0.02,
    timeToFill: 41,
    absence: 0.025,
    engagement: 0.45,
  },
  sales: {
    share: 0.16,
    growth: 0.06,
    voluntary: 0.18,
    involuntary: 0.05,
    timeToFill: 31,
    absence: 0.03,
    engagement: -0.45,
  },
  'customer-success': {
    share: 0.13,
    growth: 0.06,
    voluntary: 0.16,
    involuntary: 0.03,
    timeToFill: 27,
    absence: 0.036,
    engagement: -0.35,
  },
  marketing: {
    share: 0.07,
    growth: 0.04,
    voluntary: 0.12,
    involuntary: 0.03,
    timeToFill: 36,
    absence: 0.027,
    engagement: 0,
  },
  operations: {
    share: 0.1,
    growth: 0.03,
    voluntary: 0.115,
    involuntary: 0.03,
    timeToFill: 29,
    absence: 0.039,
    engagement: -0.3,
  },
  finance: {
    share: 0.06,
    growth: 0.03,
    voluntary: 0.075,
    involuntary: 0.015,
    timeToFill: 39,
    absence: 0.026,
    engagement: 0.1,
  },
  people: {
    share: 0.06,
    growth: 0.02,
    voluntary: 0.085,
    involuntary: 0.015,
    timeToFill: 34,
    absence: 0.028,
    engagement: 0.3,
  },
};

const LOCATION_WEIGHTS: Record<LocationId, number> = {
  lisbon: 0.28,
  berlin: 0.24,
  toronto: 0.18,
  austin: 0.16,
  remote: 0.14,
};
/** Remote hiring grows by this much weight per year of the simulation. */
const REMOTE_HIRING_DRIFT = 0.04;

const LOCATION_ATTRITION: Record<LocationId, number> = {
  lisbon: 0.95,
  berlin: 0.9,
  toronto: 1.05,
  austin: 1.15,
  remote: 0.95,
};

const LOCATION_ENGAGEMENT: Record<LocationId, number> = {
  lisbon: 0.15,
  berlin: 0,
  toronto: 0.05,
  austin: -0.2,
  remote: 0.2,
};

const LEVEL_WEIGHTS_TENURED: Record<LevelId, number> = {
  l1: 0.1,
  l2: 0.32,
  l3: 0.33,
  l4: 0.18,
  l5: 0.07,
};
const LEVEL_WEIGHTS_EXISTING: Record<LevelId, number> = {
  l1: 0.24,
  l2: 0.4,
  l3: 0.23,
  l4: 0.1,
  l5: 0.03,
};
const LEVEL_WEIGHTS_HIRES: Record<LevelId, number> = {
  l1: 0.32,
  l2: 0.4,
  l3: 0.2,
  l4: 0.07,
  l5: 0.01,
};

const LEVEL_ATTRITION: Record<LevelId, number> = {
  l1: 1.25,
  l2: 1.05,
  l3: 0.9,
  l4: 0.8,
  l5: 0.7,
};

const LEVEL_TIME_TO_FILL: Record<LevelId, number> = {
  l1: 0.8,
  l2: 1,
  l3: 1.2,
  l4: 1.5,
  l5: 1.9,
};

const EMPLOYMENT_TYPE_WEIGHTS: Record<EmploymentTypeId, number> = {
  'full-time': 0.85,
  'part-time': 0.08,
  'fixed-term': 0.07,
};

/** Voluntary exits by calendar month (January first): a new-year peak, a quiet December. */
const VOLUNTARY_SEASON = [1.35, 1.2, 1.15, 1, 0.95, 0.9, 1.05, 1, 0.95, 0.9, 0.85, 0.7] as const;
/** Absence by calendar month: higher in winter. */
const ABSENCE_SEASON = [1.35, 1.3, 1.1, 0.95, 0.9, 0.85, 0.8, 0.8, 0.95, 1.05, 1.15, 1.25] as const;
const SURVEY_MONTHS = new Set([2, 5, 8, 11]);
const SURVEY_DAY_OF_MONTH = 15;

/** Scales every voluntary rate, to land company-wide attrition in a typical 12–16% range. */
const VOLUNTARY_CALIBRATION = 0.85;

function annualToMonthly(annualRate: number): number {
  return 1 - (1 - Math.min(annualRate, 0.95)) ** (1 / 12);
}

function tenureAttrition(tenureYears: number): number {
  if (tenureYears < 1) return 1.4;
  if (tenureYears < 2) return 1.15;
  if (tenureYears < 5) return 1;
  return 0.75;
}

function randomWeekday(rng: Random, first: Day, last: Day): Day {
  for (;;) {
    const day = rng.int(first, last);
    const w = weekday(day);
    if (w !== 0 && w !== 6) return day;
  }
}

function seasonFactor(factors: readonly number[], month: MonthKey): number {
  return factors[monthOfYear(month) - 1] ?? 1;
}

export function generateDataset(seed: number = DEFAULT_SEED): Dataset {
  const rng = new Random(seed);
  const start = monthStart(DATA_FROM);
  const departmentShares = Object.fromEntries(
    DEPARTMENT_IDS.map((id) => [id, DEPARTMENTS[id].share]),
  ) as Record<DepartmentId, number>;

  const employees: Employee[] = [];
  const initialSize = Object.fromEntries(DEPARTMENT_IDS.map((id) => [id, 0])) as Record<
    DepartmentId,
    number
  >;

  // People already employed when the data starts. Tenure is roughly exponential, so most
  // people joined in the last few years and a long tail has been around for over a decade.
  for (let i = 0; i < INITIAL_HEADCOUNT; i++) {
    const department = rng.weighted(departmentShares);
    const tenureDays = Math.min(Math.round(rng.exponential(3.2) * DAYS_PER_YEAR), 18 * 365);
    initialSize[department]++;
    employees.push({
      department,
      location: rng.weighted(LOCATION_WEIGHTS),
      level: rng.weighted(
        tenureDays > 5 * DAYS_PER_YEAR ? LEVEL_WEIGHTS_TENURED : LEVEL_WEIGHTS_EXISTING,
      ),
      employmentType: rng.weighted(EMPLOYMENT_TYPE_WEIGHTS),
      hireDay: start - 1 - tenureDays,
      exitDay: null,
      exitType: null,
      requisitionOpenedDay: null,
    });
  }

  const months = monthRange(DATA_FROM, DATA_TO);
  let active = employees.slice();

  months.forEach((month, monthIndex) => {
    const first = monthStart(month);
    const last = monthEnd(month);
    const ordinal = monthOrdinal(month);
    const inFreeze = ordinal >= FREEZE_FROM && ordinal <= FREEZE_TO;
    const voluntarySeason = seasonFactor(VOLUNTARY_SEASON, month);
    // Recruiting slows during the freeze (fewer recruiters) and in the catch-up after it.
    const recruitingLoad = inFreeze
      ? 1.3
      : ordinal > FREEZE_TO && ordinal <= FREEZE_TO + 4
        ? 1.15
        : 1;

    // Exits.
    const exits = Object.fromEntries(DEPARTMENT_IDS.map((id) => [id, 0])) as Record<
      DepartmentId,
      number
    >;
    const remaining: Employee[] = [];
    for (const person of active) {
      const profile = DEPARTMENTS[person.department];
      const tenureYears = (first - person.hireDay) / DAYS_PER_YEAR;
      const voluntary =
        annualToMonthly(
          profile.voluntary *
            LEVEL_ATTRITION[person.level] *
            LOCATION_ATTRITION[person.location] *
            tenureAttrition(tenureYears) *
            VOLUNTARY_CALIBRATION *
            // Fewer people resign while the job market inside and outside is quiet.
            (inFreeze ? 0.85 : 1),
        ) * voluntarySeason;
      const involuntary = annualToMonthly(
        profile.involuntary * (person.employmentType === 'fixed-term' ? 3 : 1),
      );
      // People hired this month do not leave in the same month.
      const r = person.hireDay >= first ? 1 : rng.next();
      if (r < voluntary + involuntary) {
        person.exitDay = rng.int(first + 1, last);
        person.exitType = r < voluntary ? 'voluntary' : 'involuntary';
        exits[person.department]++;
      } else {
        remaining.push(person);
      }
    }
    active = remaining;

    // Hires: backfill most leavers, then grow towards the target size. During the freeze only
    // some roles are backfilled and nobody is hired for growth; afterwards departments catch
    // up gradually rather than all at once.
    const current = Object.fromEntries(DEPARTMENT_IDS.map((id) => [id, 0])) as Record<
      DepartmentId,
      number
    >;
    for (const person of active) current[person.department]++;
    const yearsIn = (monthIndex + 1) / 12;
    const locationWeights = {
      ...LOCATION_WEIGHTS,
      remote: LOCATION_WEIGHTS.remote + REMOTE_HIRING_DRIFT * yearsIn,
    };

    for (const department of DEPARTMENT_IDS) {
      const profile = DEPARTMENTS[department];
      const backfill = rng.binomial(exits[department], inFreeze ? 0.55 : 0.92);
      const target = initialSize[department] * (1 + profile.growth) ** yearsIn;
      const catchUpLimit = Math.ceil(initialSize[department] * 0.02);
      const growth = inFreeze
        ? 0
        : Math.min(catchUpLimit, Math.max(0, Math.round(target - current[department] - backfill)));

      for (let h = 0; h < backfill + growth; h++) {
        const level = rng.weighted(LEVEL_WEIGHTS_HIRES);
        const hireDay = randomWeekday(rng, first, last);
        const timeToFill = Math.max(
          7,
          Math.round(
            rng.logNormal(profile.timeToFill * LEVEL_TIME_TO_FILL[level] * recruitingLoad, 0.35),
          ),
        );
        const hire: Employee = {
          department,
          location: rng.weighted(locationWeights),
          level,
          employmentType: rng.weighted(EMPLOYMENT_TYPE_WEIGHTS),
          hireDay,
          exitDay: null,
          exitType: null,
          requisitionOpenedDay: hireDay - timeToFill,
        };
        employees.push(hire);
        active.push(hire);
      }
    }
  });

  const result = createDataset({ from: DATA_FROM, to: DATA_TO, employees });
  fillAbsence(result, rng);
  fillSurveys(result, rng);
  return result;
}

function fillAbsence(dataset: Dataset, rng: Random): void {
  const { months, employees, scheduledDays, absentDays } = dataset;
  const seasons = months.map((month) => seasonFactor(ABSENCE_SEASON, month));
  employees.forEach((person, e) => {
    // Some people are absent far more often than others, and stay that way.
    const propensity = rng.logNormal(0.85, 0.6);
    const base = DEPARTMENTS[person.department].absence * propensity;
    for (let m = 0; m < months.length; m++) {
      const index = e * months.length + m;
      const scheduled = scheduledDays[index] ?? 0;
      if (scheduled === 0) continue;
      absentDays[index] = rng.binomial(scheduled, Math.min(0.5, base * (seasons[m] ?? 1)));
    }
  });
}

function fillSurveys(dataset: Dataset, rng: Random): void {
  const { months, employees } = dataset;
  const waveMonth: number[] = [];
  const waveEmployee: number[] = [];
  const waveScore: number[] = [];

  months.forEach((month, m) => {
    if (!SURVEY_MONTHS.has(monthOfYear(month))) return;
    const surveyDay = monthStart(month) + SURVEY_DAY_OF_MONTH - 1;
    const ordinal = monthOrdinal(month);
    // Morale dips during the freeze and recovers slowly afterwards.
    const climate =
      ordinal >= FREEZE_FROM && ordinal <= FREEZE_TO
        ? -0.6
        : ordinal > FREEZE_TO && ordinal <= FREEZE_TO + 3
          ? -0.3
          : 0;

    employees.forEach((person, e) => {
      if (!isEmployedOn(person, surveyDay)) return;
      const leavingSoon =
        person.exitType === 'voluntary' &&
        person.exitDay !== null &&
        person.exitDay - surveyDay < 180;
      if (!rng.chance(leavingSoon ? 0.6 : 0.74)) return;

      const tenureYears = (surveyDay - person.hireDay) / DAYS_PER_YEAR;
      const latent =
        7.85 +
        DEPARTMENTS[person.department].engagement +
        LOCATION_ENGAGEMENT[person.location] +
        (tenureYears < 0.5 ? 0.7 : tenureYears > 5 ? -0.2 : 0) +
        (person.level === 'l4' || person.level === 'l5' ? 0.4 : 0) +
        climate +
        (leavingSoon ? -1.8 : 0) +
        1.7 * rng.normal();

      waveMonth.push(m);
      waveEmployee.push(e);
      waveScore.push(Math.min(10, Math.max(0, Math.round(latent))));
    });
  });

  dataset.surveys = {
    month: Uint16Array.from(waveMonth),
    employee: Uint32Array.from(waveEmployee),
    score: Uint8Array.from(waveScore),
  };
}

let cached: Dataset | undefined;

/** The dataset the API serves, generated on first use and kept for the process lifetime. */
export function getDataset(): Dataset {
  cached ??= generateDataset();
  return cached;
}
