import { LoadingPanel } from '@/components/common/LoadingPanel';
import { useDateRange, useMessages, useTimezone } from '@/components/hooks';
import { useWebsiteStatsQuery } from '@/components/hooks/queries/useWebsiteStatsQuery';
import { MetricCard } from '@/components/metrics/MetricCard';
import { MetricsBar } from '@/components/metrics/MetricsBar';
import { formatLongNumber, formatShortTime } from '@/lib/format';

export type WebsiteMetricKey =
  | 'visitors'
  | 'visits'
  | 'pageviews'
  | 'bounceRate'
  | 'visitDuration';

interface WebsiteMetric {
  key: WebsiteMetricKey;
  label: string;
  value: number;
  prev?: number;
  change: number;
  formatValue: (n: any) => string;
  reverseColors?: boolean;
}

export function WebsiteMetricsBar({
  websiteId,
  compareMode,
  activeMetric,
  onMetricSelect,
}: {
  websiteId: string;
  showChange?: boolean;
  compareMode?: boolean;
  activeMetric?: WebsiteMetricKey;
  onMetricSelect?: (metric: WebsiteMetricKey) => void;
}) {
  const { timezone } = useTimezone();
  const { isAllTime, dateCompare, hasComparison } = useDateRange({ timezone });
  const { t, labels, getErrorMessage } = useMessages();
  const { data, isLoading, isFetching, error } = useWebsiteStatsQuery({
    websiteId,
    compare: compareMode ? dateCompare?.compare : undefined,
  });

  const { pageviews, visitors, visits, bounces, totaltime, comparison } = data || {};

  const metrics: WebsiteMetric[] | null = data
    ? [
        {
          key: 'visitors',
          value: visitors,
          label: t(labels.visitors),
          change: visitors - comparison.visitors,
          formatValue: formatLongNumber,
        },
        {
          key: 'visits',
          value: visits,
          label: t(labels.visits),
          change: visits - comparison.visits,
          formatValue: formatLongNumber,
        },
        {
          key: 'pageviews',
          value: pageviews,
          label: t(labels.views),
          change: pageviews - comparison.pageviews,
          formatValue: formatLongNumber,
        },
        {
          key: 'bounceRate',
          label: t(labels.bounceRate),
          value: visits ? (Math.min(visits, bounces) / visits) * 100 : 0,
          prev: comparison.visits
            ? (Math.min(comparison.visits, comparison.bounces) / comparison.visits) * 100
            : 0,
          change:
            (visits ? (Math.min(visits, bounces) / visits) * 100 : 0) -
            (comparison.visits
              ? (Math.min(comparison.visits, comparison.bounces) / comparison.visits) * 100
              : 0),
          formatValue: n => `${Math.round(+n)}%`,
          reverseColors: true,
        },
        {
          key: 'visitDuration',
          label: t(labels.visitDuration),
          value: visits ? totaltime / visits : 0,
          prev: comparison.visits ? comparison.totaltime / comparison.visits : 0,
          change:
            (visits ? totaltime / visits : 0) -
            (comparison.visits ? comparison.totaltime / comparison.visits : 0),
          formatValue: n =>
            `${+n < 0 ? '-' : ''}${formatShortTime(Math.abs(~~n), ['m', 's'], ' ')}`,
        },
      ]
    : null;

  return (
    <LoadingPanel
      data={metrics}
      isLoading={isLoading}
      isFetching={isFetching}
      error={getErrorMessage(error)}
      minHeight="136px"
    >
      <MetricsBar>
        {metrics?.map(({ key, label, value, prev, change, formatValue, reverseColors }) => {
          return (
            <MetricCard
              key={key}
              value={value}
              previousValue={prev}
              label={label}
              change={change}
              formatValue={formatValue}
              reverseColors={reverseColors}
              showChange={!isAllTime && hasComparison}
              active={activeMetric === key}
              onClick={onMetricSelect ? () => onMetricSelect(key) : undefined}
            />
          );
        })}
      </MetricsBar>
    </LoadingPanel>
  );
}
