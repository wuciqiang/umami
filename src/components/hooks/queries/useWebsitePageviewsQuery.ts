import type { ReactQueryOptions } from '@/lib/types';
import {
  convertCompareParamToUtc,
  useDateParameters,
} from '@/components/hooks/useDateParameters';
import { useTimezone } from '@/components/hooks/useTimezone';
import { useApi } from '../useApi';
import { useFilterParameters } from '../useFilterParameters';

export interface TimeSeriesPoint {
  x: string;
  y: number;
}

export interface WebsiteMetricSeries {
  visitors: TimeSeriesPoint[];
  visits: TimeSeriesPoint[];
  pageviews: TimeSeriesPoint[];
  bounceRate: TimeSeriesPoint[];
  visitDuration: TimeSeriesPoint[];
}

export interface WebsitePageviewsData {
  pageviews: TimeSeriesPoint[];
  sessions: TimeSeriesPoint[];
  series?: WebsiteMetricSeries;
  compare?: {
    pageviews: TimeSeriesPoint[];
    sessions: TimeSeriesPoint[];
    series?: WebsiteMetricSeries;
    startDate?: string;
    endDate?: string;
  };
}

export function useWebsitePageviewsQuery(
  { websiteId, compare }: { websiteId: string; compare?: string },
  options?: ReactQueryOptions<WebsitePageviewsData>,
) {
  const { get, useQuery } = useApi();
  const { toUtc } = useTimezone();
  const { startAt, endAt, unit, timezone } = useDateParameters();
  const queryParams = useFilterParameters();
  const apiCompare = convertCompareParamToUtc(compare, toUtc);

  return useQuery<WebsitePageviewsData>({
    queryKey: [
      'websites:pageviews',
      { websiteId, compare: apiCompare, startAt, endAt, unit, timezone, ...queryParams },
    ],
    queryFn: () =>
      get(`/websites/${websiteId}/pageviews`, {
        compare: apiCompare,
        startAt,
        endAt,
        unit,
        timezone,
        ...queryParams,
      }),
    enabled: !!websiteId,
    ...options,
  });
}
