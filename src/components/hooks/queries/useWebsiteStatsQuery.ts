import type { UseQueryOptions } from '@tanstack/react-query';
import {
  convertCompareParamToUtc,
  useDateParameters,
} from '@/components/hooks/useDateParameters';
import { useTimezone } from '@/components/hooks/useTimezone';
import { useApi } from '../useApi';
import { useFilterParameters } from '../useFilterParameters';

export interface WebsiteStatsData {
  pageviews: number;
  visitors: number;
  visits: number;
  bounces: number;
  totaltime: number;
  comparison: {
    pageviews: number;
    visitors: number;
    visits: number;
    bounces: number;
    totaltime: number;
  };
}

export function useWebsiteStatsQuery(
  { websiteId, compare }: { websiteId: string; compare?: string },
  options?: UseQueryOptions<WebsiteStatsData, Error, WebsiteStatsData>,
) {
  const { get, useQuery } = useApi();
  const { toUtc } = useTimezone();
  const { startAt, endAt, timezone } = useDateParameters();
  const filters = useFilterParameters();
  const apiCompare = convertCompareParamToUtc(compare, toUtc);

  return useQuery<WebsiteStatsData>({
    queryKey: ['websites:stats', { websiteId, compare: apiCompare, startAt, endAt, timezone, ...filters }],
    queryFn: () =>
      get(`/websites/${websiteId}/stats`, {
        compare: apiCompare,
        startAt,
        endAt,
        timezone,
        ...filters,
      }),
    enabled: !!websiteId,
    ...options,
  });
}
