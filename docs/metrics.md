# Metric dictionary

Every number on the dashboard is defined here. The definitions are implemented in
[`src/server/metrics/kpis.ts`](../src/server/metrics/kpis.ts) and pinned down by unit tests
with hand-computed expected values in
[`src/server/metrics/kpis.test.ts`](../src/server/metrics/kpis.test.ts).

## Conventions

- **Period.** A whole number of calendar months, `from`–`to` inclusive (for example
  `2025-12`–`2026-11`). The period starts on the first day of `from` and ends on the last day
  of `to`.
- **Dates are calendar days in UTC.** There are no times of day.
- **Employment.** A person is _employed on day d_ when `hireDate ≤ d` and either they have no
  exit date or `d < exitDate`. The exit date is the first day the person is **no longer**
  employed.
- **Population.** The filters (department, location, level, employment type) select people by
  their attributes. In this dataset attributes do not change over time: there are no
  transfers or promotions. This is a deliberate simplification (see _Limitations_).
- **Previous period.** The comparison period has the same number of months and ends the month
  before `from`. If it reaches back before the start of the data, there is no comparison.
- **Rates** are returned as fractions (`0.123`) and shown as percentages (`12.3%`).

## Headcount

| Metric                | Definition                                                     |
| --------------------- | -------------------------------------------------------------- |
| **Opening headcount** | People employed on the day before the period starts.           |
| **Closing headcount** | People employed on the last day of the period.                 |
| **Hires**             | People whose hire date falls within the period.                |
| **Exits**             | People whose exit date falls within the period.                |
| **Net change**        | `closing − opening`. Always equal to `hires − exits` (tested). |
| **Average headcount** | Mean of the month-end headcounts of the months in the period.  |

The identity `closing = opening + hires − exits` holds for every period and every filter
combination. The test suite checks it on the generated dataset.

## Attrition rate (annualised)

```
attrition rate = exits / average headcount × 12 / months in period
```

Split by exit type into **voluntary** (resignations) and **involuntary** (dismissals, end of
fixed-term contracts); the two parts add up to the total. Annualising makes a 3-month and a
12-month period comparable. With an average headcount of 0 the rate is undefined (`null`).

## Time to fill (median days)

For each hire in the period that came through a requisition: the number of days from the
date the requisition was opened to the hire date. The KPI is the **median** of these values,
because a few hard-to-fill roles would distort a mean. People already employed when the data
starts have no requisition and are not counted. With no such hires the value is `null`.

## Absence rate

```
absence rate = absent working days / scheduled working days
```

- **Scheduled working days** for a person in a month are the weekdays (Monday–Friday) on which
  they were employed. Part-time employees are scheduled for 60% of those days, rounded to the
  nearest day. Public holidays are not modelled.
- **Absent working days** are scheduled days recorded as unplanned absence (sickness and other
  unplanned leave). Planned holiday is not absence.

Both sums run over every person in the population and every month in the period. With no
scheduled days the value is `null`.

## eNPS (employee Net Promoter Score)

The engagement survey asks _"How likely are you to recommend Kestrel Works as a place to
work?"_ on a 0–10 scale. It runs in February, May, August and November; everyone employed on
the 15th of a survey month is invited.

```
eNPS = (% promoters, scores 9–10) − (% detractors, scores 0–6)
```

The result is a number from −100 to +100. All responses from the survey waves inside the
period are pooled. A period without a survey wave, or without responses, has no eNPS
(`null`). The response count is reported alongside the score.

## Small groups

People analytics must not reveal individuals. A value that describes fewer than **5 people**
is withheld and shown as "fewer than 5" instead:

| Value                                   | Withheld when                                    |
| --------------------------------------- | ------------------------------------------------ |
| Attrition rates, absence rate           | average headcount < 5                            |
| Median time to fill                     | fewer than 5 hires through a requisition         |
| eNPS                                    | average headcount < 5, or fewer than 5 responses |
| Absence heatmap cell (one group, month) | headcount at the end of that month < 5           |
| Tenure distribution                     | fewer than 5 people employed at period end       |

The rule applies to the headline KPIs, every row of a breakdown table and every cell of a
chart. A value with nothing to compute it from (no hires, no survey in the period) is shown as
"no data" rather than "fewer than 5" when the group is empty. Counts of people (headcount,
hires, exits) are always shown: the filters themselves reveal no more than an organisation
chart would. The rule is implemented in
[`src/server/metrics/privacy.ts`](../src/server/metrics/privacy.ts) and applied on the server,
so withheld values never reach the browser.

## Limitations

- Attributes are fixed per person: a transfer between departments is not modelled, so
  department-level hires and exits never include internal moves.
- No public holidays; scheduled days are weekdays only.
- The dataset is synthetic. Rates are tuned to look plausible, not to match any real company
  or benchmark.
