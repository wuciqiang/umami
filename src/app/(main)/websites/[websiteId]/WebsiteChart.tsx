import { isSameDay } from 'date-fns';
import { type ReactNode, useCallback, useMemo } from 'react';
import type { ChartAnnotation } from '@/components/charts/ChartAnnotationMarkers';
import { LoadingPanel } from '@/components/common/LoadingPanel';
import {
  useDateParameters,
  useDateRange,
  useLocale,
  useNavigation,
  useTimezone,
  useWebsiteAnnotationsQuery,
} from '@/components/hooks';
import { useWebsitePageviewsQuery } from '@/components/hooks/queries/useWebsitePageviewsQuery';
import { type ChartVariant, PageviewsChart } from '@/components/metrics/PageviewsChart';
import { type AnnotationRange, getAnnotationDateRangeValue } from '@/lib/annotations';
import { alignCompareSeries, DATE_FUNCTIONS } from '@/lib/date';
import type { WebsiteMetricKey } from './WebsiteMetricsBar';

export function WebsiteChart({
  websiteId,
  compareMode,
  showAnnotations,
  onAnnotationMoreClick,
  legendActions,
  chartType = 'line',
  activeMetric = 'visitors',
  overlayViews = false,
}: {
  websiteId: string;
  compareMode?: boolean;
  showAnnotations?: boolean;
  onAnnotationMoreClick?: (range: AnnotationRange) => void;
  legendActions?: ReactNode;
  chartType?: ChartVariant;
  activeMetric?: WebsiteMetricKey;
  overlayViews?: boolean;
}) {
  const { timezone, localFromUtc, localToUtc } = useTimezone();
  const { dateLocale } = useLocale();
  const { dateRange, dateCompare } = useDateRange({ timezone: timezone });
  const { startDate, endDate, unit, value } = dateRange;
  const compareStartDate = compareMode ? dateCompare?.startDate : undefined;
  const compareEndDate = compareMode ? dateCompare?.endDate : undefined;
  const { startAt, endAt } = useDateParameters();
  const { router, updateParams } = useNavigation();
  const { data: annotationData } = useWebsiteAnnotationsQuery(
    websiteId,
    { startAt, endAt, pageSize: 1000 },
    { enabled: !!showAnnotations && !!websiteId },
  );
  const { data, isLoading, isFetching, error } = useWebsitePageviewsQuery({
    websiteId,
    compare: compareMode ? dateCompare?.compare : undefined,
  });
  const { pageviews, sessions, series, compare } = (data || {}) as any;
  const canDrillIntoAnnotation =
    unit !== 'hour' && unit !== 'minute' && !isSameDay(startDate, endDate);

  const chartData = useMemo(() => {
    if (!data) {
      return { pageviews: [], sessions: [] };
    }

    const align = (prevSeries?: Array<{ x: string; y: number }>) =>
      compareStartDate && compareEndDate
        ? alignCompareSeries(
            prevSeries || [],
            startDate,
            endDate,
            compareStartDate,
            compareEndDate,
            unit,
            dateLocale,
          )
        : [];

    return {
      pageviews,
      sessions,
      series,
      ...(compare &&
        compareStartDate &&
        compareEndDate && {
          compare: {
            pageviews: align(compare.pageviews),
            sessions: align(compare.sessions),
            ...(series &&
              compare.series && {
                series: {
                  visitors: align(compare.series.visitors),
                  visits: align(compare.series.visits),
                  pageviews: align(compare.series.pageviews),
                  bounceRate: align(compare.series.bounceRate),
                  visitDuration: align(compare.series.visitDuration),
                },
              }),
          },
        }),
    };
  }, [compareEndDate, compareStartDate, data, dateLocale, endDate, pageviews, series, sessions, startDate, unit]);

  const annotations = useMemo<ChartAnnotation[]>(() => {
    const isSubDayUnit = unit === 'hour' || unit === 'minute';

    return (annotationData?.data || [])
      .filter(({ allDay }) => !isSubDayUnit || allDay === false)
      .map(({ id, date, note, allDay }) => {
        const annotationDate = localFromUtc(new Date(date));

        return {
          id,
          date: annotationDate,
          markerDate: DATE_FUNCTIONS[unit].start(annotationDate),
          label: note,
          allDay,
          isClickable: canDrillIntoAnnotation,
          isGroupClickable: unit === 'month',
        };
      });
  }, [annotationData, timezone, unit, canDrillIntoAnnotation]);

  const handleAnnotationClick = useCallback(
    (clicked: ChartAnnotation[]) => {
      const [annotation] = clicked;
      const hasOneDate = clicked.every(item => isSameDay(item.date, annotation.date));

      if (hasOneDate) {
        router.push(
          updateParams({
            date: getAnnotationDateRangeValue(annotation.date, annotation.allDay !== false),
            offset: undefined,
          }),
        );
        return;
      }

      const markerDate = annotation.markerDate || annotation.date;
      const start = DATE_FUNCTIONS.month.start(markerDate);
      const end = DATE_FUNCTIONS.month.end(markerDate);

      router.push(
        updateParams({
          date: `range:${start.getTime()}:${end.getTime()}`,
          offset: undefined,
        }),
      );
    },
    [router, updateParams],
  );

  const handleAnnotationMoreClick = useCallback(
    (clicked: ChartAnnotation[]) => {
      const markerDate = clicked[0].markerDate || clicked[0].date;
      const { start, end } = DATE_FUNCTIONS[unit];

      onAnnotationMoreClick?.({
        startAt: +localToUtc(start(markerDate)),
        endAt: +localToUtc(end(markerDate)),
      });
    },
    [localToUtc, onAnnotationMoreClick, unit],
  );

  return (
    <LoadingPanel data={data} isFetching={isFetching} isLoading={isLoading} error={error}>
      <PageviewsChart
        key={`${value}-${dateCompare?.compare || ''}-${chartType}-${activeMetric}-${overlayViews ? 'ov' : 'single'}`}
        data={chartData}
        minDate={startDate}
        maxDate={endDate}
        compareStartDate={compareStartDate}
        compareEndDate={compareEndDate}
        unit={unit}
        chartType={chartType}
        activeMetric={activeMetric}
        overlayViews={overlayViews}
        annotations={annotations}
        onAnnotationClick={canDrillIntoAnnotation ? handleAnnotationClick : undefined}
        onAnnotationMoreClick={onAnnotationMoreClick ? handleAnnotationMoreClick : undefined}
        legendActions={legendActions}
      />
    </LoadingPanel>
  );
}
