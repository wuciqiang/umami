import { useMemo } from 'react';
import { useLocale } from '@/components/hooks/useLocale';
import { useNavigation } from '@/components/hooks/useNavigation';
import { DATE_RANGE_CONFIG, DEFAULT_DATE_RANGE_VALUE } from '@/lib/constants';
import { getCompareDate, getOffsetDateRange, parseDateRange } from '@/lib/date';
import { getItem } from '@/lib/storage';

export function useDateRange(options: { ignoreOffset?: boolean; timezone?: string } = {}) {
  const {
    query: { date = '', unit = '', offset = 0, compare: rawCompare },
  } = useNavigation();
  const { locale } = useLocale();
  const compare = rawCompare || 'prev';
  const hasCompare = Boolean(rawCompare);
  const dateRange = useMemo(() => {
    const dateRangeObject = parseDateRange(
      date || getItem(DATE_RANGE_CONFIG) || DEFAULT_DATE_RANGE_VALUE,
      unit,
      locale,
      options.timezone,
    );

    return !options.ignoreOffset && offset
      ? getOffsetDateRange(dateRangeObject, +offset)
      : dateRangeObject;
  }, [date, unit, offset, options]);

  const parsedCompare = getCompareDate(compare, dateRange.startDate, dateRange.endDate);
  const dateCompare =
    parsedCompare.startDate && parsedCompare.endDate
      ? parsedCompare
      : getCompareDate('prev', dateRange.startDate, dateRange.endDate);

  return {
    date,
    unit,
    offset,
    compare,
    hasCompare,
    isAllTime: date.endsWith(`:all`),
    isCustomRange: date.startsWith('range:'),
    dateRange,
    dateCompare,
  };
}
