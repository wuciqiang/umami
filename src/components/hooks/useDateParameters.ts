import { parseCompareRange } from '@/lib/date';
import { useDateRange } from './useDateRange';
import { useTimezone } from './useTimezone';

function safeToISOString(date: Date, fallback: Date): string {
  try {
    return date.toISOString();
  } catch {
    return fallback.toISOString();
  }
}

export function convertCompareParamToUtc(
  compare: string | undefined,
  toUtc: (date: Date | string | number) => Date,
): string | undefined {
  if (!compare) {
    return compare;
  }

  const parsed = parseCompareRange(compare);
  if (!parsed) {
    return compare;
  }

  const utcStart = toUtc(parsed.startDate);
  const utcEnd = toUtc(parsed.endDate);
  const startMs = +utcStart;
  const endMs = +utcEnd;
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) {
    return compare;
  }

  return `range:${startMs}:${endMs}`;
}

export function useDateParameters() {
  const { timezone, toUtc, canonicalizeTimezone } = useTimezone();
  const {
    dateRange: { startDate, endDate, unit },
  } = useDateRange({ timezone });

  const utcStart = toUtc(startDate);
  const utcEnd = toUtc(endDate);
  const startAtValue = +utcStart;
  const endAtValue = +utcEnd;
  const isStartValid = Number.isFinite(startAtValue);
  const isEndValid = Number.isFinite(endAtValue);

  return {
    startAt: isStartValid ? startAtValue : +startDate,
    endAt: isEndValid ? endAtValue : +endDate,
    startDate: safeToISOString(isStartValid ? utcStart : startDate, startDate),
    endDate: safeToISOString(isEndValid ? utcEnd : endDate, endDate),
    unit,
    timezone: canonicalizeTimezone(timezone),
  };
}
