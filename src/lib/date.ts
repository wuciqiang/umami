import {
  addDays,
  addHours,
  addMinutes,
  addMonths,
  addWeeks,
  addYears,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  differenceInCalendarWeeks,
  differenceInCalendarYears,
  differenceInDays,
  differenceInHours,
  differenceInMinutes,
  endOfDay,
  endOfHour,
  endOfMinute,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isBefore,
  isDate,
  isEqual,
  isSameDay,
  isValid,
  max,
  min,
  startOfDay,
  startOfHour,
  startOfMinute,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subDays,
  subHours,
  subMinutes,
  subMonths,
  subWeeks,
  subYears,
} from 'date-fns';
import { fromZonedTime, toZonedTime } from 'date-fns-tz';
import { TIMEZONE_LEGACY } from '@/lib/constants';
import { getDateLocale } from '@/lib/lang';
import type { DateRange } from '@/lib/types';

export const TIME_UNIT = {
  minute: 'minute',
  hour: 'hour',
  day: 'day',
  week: 'week',
  month: 'month',
  year: 'year',
};

export const DATE_PERIODS = [
  'today',
  '24h',
  '7d',
  '30d',
  '0day',
  '24hour',
  '0week',
  '7day',
  '0month',
  '30day',
  '90day',
  '0year',
  '6month',
  '12month',
] as const;

export type DatePeriod = (typeof DATE_PERIODS)[number];

export const DATE_FUNCTIONS = {
  minute: {
    diff: differenceInMinutes,
    add: addMinutes,
    sub: subMinutes,
    start: startOfMinute,
    end: endOfMinute,
  },
  hour: {
    diff: differenceInHours,
    add: addHours,
    sub: subHours,
    start: startOfHour,
    end: endOfHour,
  },
  day: {
    diff: differenceInCalendarDays,
    add: addDays,
    sub: subDays,
    start: startOfDay,
    end: endOfDay,
  },
  week: {
    diff: differenceInCalendarWeeks,
    add: addWeeks,
    sub: subWeeks,
    start: startOfWeek,
    end: endOfWeek,
  },
  month: {
    diff: differenceInCalendarMonths,
    add: addMonths,
    sub: subMonths,
    start: startOfMonth,
    end: endOfMonth,
  },
  year: {
    diff: differenceInCalendarYears,
    add: addYears,
    sub: subYears,
    start: startOfYear,
    end: endOfYear,
  },
};

export const DATE_FORMATS = {
  minute: 'yyyy-MM-dd HH:mm',
  hour: 'yyyy-MM-dd HH',
  day: 'yyyy-MM-dd',
  week: "yyyy-'W'II",
  month: 'yyyy-MM',
  year: 'yyyy',
};

export function normalizeTimezone(timezone: string): string {
  return TIMEZONE_LEGACY[timezone] || timezone;
}

export function getMaxSelectableDate(now = new Date()) {
  return max([endOfYear(now), addMonths(now, 6)]);
}

export function isValidTimezone(timezone: string) {
  try {
    const normalizedTimezone = normalizeTimezone(timezone);
    Intl.DateTimeFormat(undefined, { timeZone: normalizedTimezone });
    return true;
  } catch {
    return false;
  }
}

export function getTimezone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function parseDateValue(value: string) {
  const match = value.match?.(/^(?<num>[0-9-]+)(?<unit>hour|day|week|month|year)$/);

  if (!match) return null;

  const { num, unit } = match.groups;

  return { num: +num, unit };
}

export function getPeriodDateRange(period: DatePeriod, timezone = 'UTC', now = new Date()) {
  switch (period) {
    case '24h':
      return { startDate: subHours(now, 24), endDate: now };
    case '7d':
      return { startDate: subDays(now, 7), endDate: now };
    case '30d':
      return { startDate: subDays(now, 30), endDate: now };
    case 'today': {
      const zonedNow = toZonedTime(now, timezone);

      return {
        startDate: fromZonedTime(startOfDay(zonedNow), timezone),
        endDate: fromZonedTime(endOfDay(zonedNow), timezone),
      };
    }
    default: {
      const dateRange = parseDateRange(period, undefined, 'en-US', timezone, now);

      return {
        startDate: fromZonedTime(dateRange.startDate, timezone),
        endDate: fromZonedTime(dateRange.endDate, timezone),
      };
    }
  }
}

export function parseDateRange(
  value: string,
  unitValue?: string,
  locale = 'en-US',
  timezone?: string,
  nowValue = new Date(),
): DateRange {
  if (typeof value !== 'string') {
    return null;
  }

  if (value.startsWith('range')) {
    const [, startTime, endTime] = value.split(':');

    const startTimestamp = Number(startTime);
    const endTimestamp = Number(endTime);

    if (!startTime || !endTime || Number.isNaN(startTimestamp) || Number.isNaN(endTimestamp)) {
      return null;
    }

    const startDate = new Date(startTimestamp);
    const endDate = new Date(endTimestamp);

    if (!isValid(startDate) || !isValid(endDate)) {
      return null;
    }

    const unit = getMinimumUnit(startDate, endDate, true);

    return {
      startDate,
      endDate,
      value,
      ...parseDateValue(value),
      unit,
    };
  }

  const date = nowValue;
  const now = timezone ? toZonedTime(date, timezone) : date;
  const dateLocale = getDateLocale(locale);
  if (value === 'yesterday') {
    const yesterday = subDays(now, 1);

    return {
      startDate: startOfDay(yesterday),
      endDate: endOfDay(yesterday),
      unit: unitValue || 'hour',
      offset: 0,
      num: 1,
      value,
    };
  }

  const dateValue = parseDateValue(value);

  if (!dateValue) {
    return null;
  }

  const { num = 1, unit } = dateValue;

  switch (unit) {
    case 'hour':
      return {
        startDate: num ? subHours(startOfHour(now), num) : startOfHour(now),
        endDate: endOfHour(now),
        offset: 0,
        num: num || 1,
        unit: unitValue || unit,
        value,
      };
    case 'day':
      return {
        startDate: num ? subDays(startOfDay(now), num) : startOfDay(now),
        endDate: endOfDay(now),
        unit: unitValue ? unitValue : num ? 'day' : 'hour',
        offset: 0,
        num: num || 1,
        value,
      };
    case 'week':
      return {
        startDate: num
          ? subWeeks(startOfWeek(now, { locale: dateLocale }), num)
          : startOfWeek(now, { locale: dateLocale }),
        endDate: endOfWeek(now, { locale: dateLocale }),
        unit: unitValue || 'day',
        offset: 0,
        num: num || 1,
        value,
      };
    case 'month':
      return {
        startDate: num ? subMonths(startOfMonth(now), num) : startOfMonth(now),
        endDate: endOfMonth(now),
        unit: unitValue ? unitValue : num ? 'month' : 'day',
        offset: 0,
        num: num || 1,
        value,
      };
    case 'year':
      return {
        startDate: num ? subYears(startOfYear(now), num) : startOfYear(now),
        endDate: endOfYear(now),
        unit: unitValue || 'month',
        offset: 0,
        num: num || 1,
        value,
      };
  }
}

export function getOffsetDateRange(dateRange: DateRange, offset: number) {
  if (offset === 0) {
    return dateRange;
  }

  const { startDate, endDate, unit, num, value } = dateRange;

  const change = num * offset;
  const { add } = DATE_FUNCTIONS[unit];
  const { unit: originalUnit } = parseDateValue(value) || {};

  if (value === 'yesterday') {
    return {
      ...dateRange,
      offset,
      startDate: addDays(startDate, change),
      endDate: addDays(endDate, change),
    };
  }

  switch (originalUnit) {
    case 'day':
      return {
        ...dateRange,
        offset,
        startDate: addDays(startDate, change),
        endDate: addDays(endDate, change),
      };
    case 'week':
      return {
        ...dateRange,
        offset,
        startDate: addWeeks(startDate, change),
        endDate: addWeeks(endDate, change),
      };
    case 'month':
      return {
        ...dateRange,
        offset,
        startDate: addMonths(startDate, change),
        // endDate is the end of a month, and addMonths keeps its day number
        // (Sep 30 - 1 month = Aug 30), so re-anchor it to the end of the target month.
        endDate: endOfMonth(addMonths(endDate, change)),
      };
    case 'year':
      return {
        ...dateRange,
        offset,
        startDate: addYears(startDate, change),
        endDate: addYears(endDate, change),
      };
    default:
      return {
        startDate: add(startDate, change),
        endDate: add(endDate, change),
        offset,
        value,
        unit,
        num,
      };
  }
}

export function getAllowedUnits(startDate: Date, endDate: Date) {
  const units = ['minute', 'hour', 'day', 'month', 'year'];
  const minUnit = getMinimumUnit(startDate, endDate);
  const index = units.indexOf(minUnit === 'year' ? 'month' : minUnit);

  return index >= 0 ? units.splice(index) : [];
}

export function getMinimumUnit(
  startDate: number | Date,
  endDate: number | Date,
  isDateRange: boolean = false,
) {
  if (differenceInMinutes(endDate, startDate) <= 60) {
    return 'minute';
  } else if (
    isDateRange
      ? differenceInHours(endDate, startDate) <= 48
      : differenceInDays(endDate, startDate) <= 30
  ) {
    return 'hour';
  } else if (differenceInCalendarMonths(endDate, startDate) <= 7) {
    return 'day';
  } else if (differenceInCalendarMonths(endDate, startDate) <= 24) {
    return 'month';
  }

  return 'year';
}

export function maxDate(...args: Date[]) {
  return max(args.filter(n => isDate(n)));
}

export function minDate(...args: any[]) {
  return min(args.filter(n => isDate(n)));
}

export function parseCompareRange(compare?: string): { startDate: Date; endDate: Date } | null {
  if (typeof compare !== 'string') {
    return null;
  }

  const match = /^range:(\d+):(\d+)$/.exec(compare);
  if (!match) {
    return null;
  }

  const startMs = Number(match[1]);
  const endMs = Number(match[2]);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || startMs > endMs) {
    return null;
  }

  return {
    startDate: new Date(startMs),
    endDate: new Date(endMs),
  };
}

const HOUR_MS = 60 * 60 * 1000;

function isFullZonedDaySpan(startDate: Date, endDate: Date, timezone: string): number | null {
  const zonedStart = toZonedTime(startDate, timezone);
  const zonedEnd = toZonedTime(endDate, timezone);

  if (
    +startDate !== +fromZonedTime(startOfDay(zonedStart), timezone) ||
    +endDate !== +fromZonedTime(endOfDay(zonedEnd), timezone)
  ) {
    return null;
  }

  return differenceInCalendarDays(zonedEnd, zonedStart) + 1;
}

export function getCompareDate(
  compare: string,
  startDate: Date,
  endDate: Date,
  now?: Date,
  timezone?: string,
) {
  // Ranges include both ends, so a period is one millisecond longer than endDate - startDate.
  const length = +endDate - +startDate + 1;
  // With `now`, compare only the elapsed part, in whole hours so that ClickHouse's hourly
  // rollups and relational raw events cover exactly the same window.
  const isOngoing = Boolean(now && now < endDate);
  const elapsedMs = isOngoing
    ? Math.max(0, Math.floor((+(now as Date) - +startDate) / HOUR_MS) * HOUR_MS)
    : length;

  if (compare === 'yoy') {
    const compareStartDate = timezone
      ? fromZonedTime(subYears(toZonedTime(startDate, timezone), 1), timezone)
      : subYears(startDate, 1);
    const fullCompareEnd = timezone
      ? fromZonedTime(subYears(toZonedTime(endDate, timezone), 1), timezone)
      : subYears(endDate, 1);

    return {
      compare,
      startDate: compareStartDate,
      endDate: isOngoing
        ? new Date(Math.min(+fullCompareEnd, +compareStartDate + elapsedMs - 1))
        : fullCompareEnd,
    };
  }

  if (compare === 'prev') {
    const fullDays = timezone ? isFullZonedDaySpan(startDate, endDate, timezone) : null;
    if (fullDays !== null && timezone) {
      const zonedStart = toZonedTime(startDate, timezone);
      const zonedEnd = toZonedTime(endDate, timezone);
      const compareStartDate = fromZonedTime(startOfDay(subDays(zonedStart, fullDays)), timezone);
      const fullCompareEnd = fromZonedTime(endOfDay(subDays(zonedEnd, fullDays)), timezone);

      return {
        compare,
        startDate: compareStartDate,
        endDate: isOngoing
          ? new Date(Math.min(+fullCompareEnd, +compareStartDate + elapsedMs - 1))
          : fullCompareEnd,
      };
    }

    const compareStartDate = new Date(+startDate - length);

    return {
      compare,
      startDate: compareStartDate,
      endDate: new Date(+compareStartDate + elapsedMs - 1),
    };
  }

  const customRange = parseCompareRange(compare);
  if (customRange) {
    return {
      compare,
      startDate: customRange.startDate,
      endDate: isOngoing
        ? new Date(Math.min(+customRange.endDate, +customRange.startDate + elapsedMs - 1))
        : customRange.endDate,
    };
  }

  return {};
}

export function getDayOfWeekAsDate(dayOfWeek: number) {
  const startOfWeekDay = startOfWeek(new Date());
  const daysToAdd = [0, 1, 2, 3, 4, 5, 6].indexOf(dayOfWeek);
  let currentDate = addDays(startOfWeekDay, daysToAdd);

  // Ensure we're not returning a past date
  if (isSameDay(currentDate, startOfWeekDay)) {
    currentDate = addDays(currentDate, 7);
  }

  return currentDate;
}

export function formatDate(
  date: string | number | Date,
  dateFormat: string = 'PPpp',
  locale = 'en-US',
) {
  return format(typeof date === 'string' ? new Date(date) : date, dateFormat, {
    locale: getDateLocale(locale),
  });
}

// Backend bucket values are already zone-shifted and stamped with a literal "Z",
// so they must be read back via UTC getters, not the browser's own zone. Values
// without a "Z" (e.g. PropertyDateChart's own bucket keys) are read as-is.
export function parseBackendDate(value: string | number | Date): Date {
  if (typeof value === 'string') {
    if (value.endsWith('Z')) {
      return toZonedTime(new Date(value), 'UTC');
    }

    if (/^\d{4}-\d{2}-\d{2} \d{2}$/.test(value)) {
      return new Date(`${value.replace(' ', 'T')}:00:00`);
    }

    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value)) {
      return new Date(`${value.replace(' ', 'T')}:00`);
    }
  }

  return new Date(value);
}

export function generateTimeSeries(
  data: { x: string; y: number; d?: string }[],
  minDate: Date,
  maxDate: Date,
  unit: string,
  locale: string,
) {
  const add = DATE_FUNCTIONS[unit].add;
  const start = DATE_FUNCTIONS[unit].start;
  const fmt = DATE_FORMATS[unit];

  let current = start(minDate);
  const end = start(maxDate);

  const timeseries: string[] = [];

  while (isBefore(current, end) || isEqual(current, end)) {
    timeseries.push(formatDate(current, fmt, locale));
    current = add(current, 1);
  }

  const lookup = new Map(
    data.map(({ x, y, d }) => [formatDate(parseBackendDate(x), fmt, locale), { x, y, d }]),
  );

  return timeseries.map(t => {
    const { x, y, d } = lookup.get(t) || {};

    return { x: t, d: d ?? x, y: y ?? null };
  });
}

const BUCKET_FORMAT = "yyyy-MM-dd'T'HH:mm:ss";

// Places each comparison bucket at the same position in the current period (hour N of
// yesterday under hour N of today), so an empty bucket in either period cannot shift the
// series. Buckets are zero-filled through endDate and omitted after it, so the comparison
// stops where the current period does. All dates are wall-clock dates in the display timezone.
export function alignCompareSeries(
  data: { x: string; y: number }[],
  compareStartDate: Date,
  startDate: Date,
  endDate: Date,
  unit: string,
) {
  const { add, diff, start } = DATE_FUNCTIONS[unit];
  const compareStart = start(compareStartDate);
  const currentStart = start(startDate);
  const values = new Map(
    data.map(({ x, y }) => [diff(start(parseBackendDate(x)), compareStart), { x, y }]),
  );
  const count = diff(start(endDate), currentStart) + 1;

  return Array.from({ length: Math.max(0, count) }, (_, i) => ({
    x: formatDate(add(currentStart, i), BUCKET_FORMAT),
    y: values.get(i)?.y ?? 0,
    d: values.get(i)?.x ?? formatDate(add(compareStart, i), BUCKET_FORMAT),
  }));
}

export function getDateRangeValue(startDate: Date, endDate: Date) {
  return `range:${startDate.getTime()}:${endDate.getTime()}`;
}

export function getMonthDateRangeValue(date: Date) {
  return getDateRangeValue(startOfMonth(date), endOfMonth(date));
}

export function isInvalidDate(date: any) {
  return date instanceof Date && Number.isNaN(date.getTime());
}
