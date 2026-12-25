import { useTheme } from '@umami/react-zen';
import { useCallback, useMemo } from 'react';
import type { WebsiteMetricKey } from '@/app/(main)/websites/[websiteId]/WebsiteMetricsBar';
import { BarChart, type BarChartProps } from '@/components/charts/BarChart';
import { LineAreaChart } from '@/components/charts/LineAreaChart';
import { useLocale, useMessages, useTimezone } from '@/components/hooks';
import type { WebsiteMetricSeries } from '@/components/hooks/queries/useWebsitePageviewsQuery';
import { isSameDay } from 'date-fns';
import { renderDateLabels } from '@/lib/charts';
import { getThemeColors } from '@/lib/colors';
import { DATE_FUNCTIONS, formatDate, generateTimeSeries, parseBackendDate } from '@/lib/date';
import { formatLongNumber, formatShortTime } from '@/lib/format';

export type ChartVariant = 'line' | 'bar';

export interface PageviewsChartProps extends BarChartProps {
  data: {
    pageviews: any[];
    sessions: any[];
    series?: WebsiteMetricSeries;
    compare?: {
      pageviews: any[];
      sessions: any[];
      series?: WebsiteMetricSeries;
    };
  };
  unit: string;
  chartType?: ChartVariant;
  activeMetric?: WebsiteMetricKey;
  overlayViews?: boolean;
  compareStartDate?: Date;
  compareEndDate?: Date;
}

const PRIMARY_LINE_COLOR = '#2680eb';
const SECONDARY_LINE_COLOR = '#0ea5e9';
const COMPARE_LINE_COLOR = '#94a3b8';

function createAreaGradient(hexColor: string, topAlpha = 0.2) {
  return (context: any) => {
    const chart = context.chart;
    const { ctx, chartArea } = chart;
    if (!chartArea) {
      return `rgba(38, 128, 235, ${topAlpha})`;
    }
    const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
    const r = Number.parseInt(hexColor.slice(1, 3), 16);
    const g = Number.parseInt(hexColor.slice(3, 5), 16);
    const b = Number.parseInt(hexColor.slice(5, 7), 16);
    gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${topAlpha})`);
    gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    return gradient;
  };
}

/**
 * For line charts, missing buckets in the past/current period represent zero traffic
 * and must be zero-filled so the line stays continuous and isolated active buckets
 * do not vanish. Future buckets (after the current bucket in report timezone) remain
 * null so the line stops cleanly at "now".
 */
export function fillElapsedLineNulls<T extends { x: string; y: number | null; d?: string }>(
  points: T[],
  unit: string,
  nowInReportTz: Date,
): T[] {
  const unitStart = DATE_FUNCTIONS[unit]?.start;
  const cutoffMs = unitStart ? unitStart(nowInReportTz).getTime() : nowInReportTz.getTime();

  return points.map(point => {
    if (point.y !== null && point.y !== undefined) {
      return point;
    }

    const parsed = parseBackendDate(point.x);
    if (Number.isNaN(parsed.getTime()) || parsed.getTime() > cutoffMs) {
      return point;
    }

    return { ...point, y: 0 };
  });
}

export function PageviewsChart({
  data,
  unit,
  minDate,
  maxDate,
  chartType = 'line',
  activeMetric = 'visitors',
  overlayViews = false,
  compareStartDate,
  compareEndDate,
  onBarClick,
  ...props
}: PageviewsChartProps) {
  const { t, labels } = useMessages();
  const { theme } = useTheme();
  const { locale, dateLocale } = useLocale();
  const { fromUtc } = useTimezone();
  const { colors } = useMemo(() => getThemeColors(theme), [theme]);

  const comparePeriodLabel = useMemo(() => {
    if (!compareStartDate || !compareEndDate) {
      return t(labels.previous);
    }

    if (isSameDay(compareStartDate, compareEndDate)) {
      return formatDate(compareStartDate, 'PP', locale);
    }

    return `${formatDate(compareStartDate, 'PP', locale)} — ${formatDate(compareEndDate, 'PP', locale)}`;
  }, [compareEndDate, compareStartDate, labels.previous, locale, t]);

  const metricMeta = useMemo(() => {
    const map: Record<
      WebsiteMetricKey,
      {
        label: string;
        getSeries: (src?: { pageviews?: any[]; sessions?: any[]; series?: WebsiteMetricSeries }) => any[];
        formatValue: (n: number) => string;
        renderY?: (label: string) => string;
        suggestedMax?: number;
      }
    > = {
      visitors: {
        label: t(labels.visitors),
        getSeries: src => src?.series?.visitors || src?.sessions || [],
        formatValue: n => formatLongNumber(Math.round(n)),
      },
      visits: {
        label: t(labels.visits),
        getSeries: src => src?.series?.visits || src?.sessions || [],
        formatValue: n => formatLongNumber(Math.round(n)),
      },
      pageviews: {
        label: t(labels.views),
        getSeries: src => src?.series?.pageviews || src?.pageviews || [],
        formatValue: n => formatLongNumber(Math.round(n)),
      },
      bounceRate: {
        label: t(labels.bounceRate),
        getSeries: src => src?.series?.bounceRate || [],
        formatValue: n => `${Math.round(n)}%`,
        renderY: val => `${Math.round(Number(val))}%`,
        suggestedMax: 100,
      },
      visitDuration: {
        label: t(labels.visitDuration),
        getSeries: src => src?.series?.visitDuration || [],
        formatValue: n => formatShortTime(Math.max(0, Math.round(n)), ['m', 's'], ' '),
        renderY: val => formatShortTime(Math.max(0, Math.round(Number(val))), ['m', 's'], ' '),
      },
    };
    return map[activeMetric] || map.visitors;
  }, [activeMetric, labels, t]);

  const lineChartData: any = useMemo(() => {
    if (!data) return;

    const nowInReportTz = fromUtc(new Date());
    const primaryPoints = fillElapsedLineNulls(
      generateTimeSeries(metricMeta.getSeries(data), minDate, maxDate, unit, dateLocale),
      unit,
      nowInReportTz,
    );

    const datasets: any[] = [
      {
        type: 'line',
        label: metricMeta.label,
        data: primaryPoints,
        borderColor: PRIMARY_LINE_COLOR,
        backgroundColor: createAreaGradient(PRIMARY_LINE_COLOR, theme === 'dark' ? 0.24 : 0.16),
        borderWidth: 2.5,
        fill: true,
        order: 1,
      },
    ];

    if (activeMetric === 'visitors' && overlayViews) {
      datasets.push({
        type: 'line',
        label: t(labels.views),
        data: fillElapsedLineNulls(
          generateTimeSeries(
            data.series?.pageviews || data.pageviews || [],
            minDate,
            maxDate,
            unit,
            dateLocale,
          ),
          unit,
          nowInReportTz,
        ),
        borderColor: SECONDARY_LINE_COLOR,
        backgroundColor: 'transparent',
        borderWidth: 1.75,
        borderDash: [5, 4],
        fill: false,
        order: 2,
      });
    }

    if (data.compare) {
      const rawCompare = metricMeta.getSeries(data.compare);
      datasets.push({
        type: 'line',
        label: `${metricMeta.label} (${comparePeriodLabel})`,
        data: generateTimeSeries(rawCompare, minDate, maxDate, unit, dateLocale),
        borderColor: COMPARE_LINE_COLOR,
        backgroundColor: 'transparent',
        borderWidth: 1.75,
        borderDash: [4, 4],
        fill: false,
        order: 3,
      });
    }

    return {
      __id: Date.now(),
      datasets,
    };
  }, [
    activeMetric,
    comparePeriodLabel,
    data,
    dateLocale,
    fromUtc,
    labels,
    maxDate,
    metricMeta,
    minDate,
    overlayViews,
    t,
    theme,
    unit,
  ]);

  const barChartData: any = useMemo(() => {
    if (!data) return;

    const resolveComparePoints = (rawCompare: any[] = []) =>
      generateTimeSeries(rawCompare, minDate, maxDate, unit, dateLocale);

    if (activeMetric !== 'visitors' && activeMetric !== 'pageviews') {
      const primaryBarPoints = generateTimeSeries(
        metricMeta.getSeries(data),
        minDate,
        maxDate,
        unit,
        dateLocale,
      );

      return {
        __id: Date.now(),
        datasets: [
          {
            type: 'bar',
            label: metricMeta.label,
            data: primaryBarPoints,
            borderWidth: 1,
            barPercentage: 0.85,
            categoryPercentage: 0.85,
            ...colors.chart.visitors,
            order: 2,
          },
          ...(data.compare
            ? [
                {
                  type: 'line',
                  label: `${metricMeta.label} (${comparePeriodLabel})`,
                  data: resolveComparePoints(metricMeta.getSeries(data.compare)),
                  borderWidth: 2,
                  backgroundColor: COMPARE_LINE_COLOR,
                  borderColor: COMPARE_LINE_COLOR,
                  order: 1,
                },
              ]
            : []),
        ],
      };
    }

    const sessionBarPoints = generateTimeSeries(data.sessions, minDate, maxDate, unit, dateLocale);
    const pageviewBarPoints = generateTimeSeries(
      data.pageviews,
      minDate,
      maxDate,
      unit,
      dateLocale,
    );

    return {
      __id: Date.now(),
      datasets: [
        {
          type: 'bar',
          label: t(labels.visitors),
          data: sessionBarPoints,
          borderWidth: 1,
          barPercentage: 0.9,
          categoryPercentage: 0.9,
          ...colors.chart.visitors,
          order: 3,
        },
        {
          type: 'bar',
          label: t(labels.views),
          data: pageviewBarPoints,
          barPercentage: 0.9,
          categoryPercentage: 0.9,
          borderWidth: 1,
          ...colors.chart.views,
          order: 4,
        },
        ...(data.compare
          ? [
              {
                type: 'line',
                label: `${t(labels.views)} (${comparePeriodLabel})`,
                data: resolveComparePoints(data.compare.pageviews),
                borderWidth: 2,
                backgroundColor: '#8601B0',
                borderColor: '#8601B0',
                order: 1,
              },
              {
                type: 'line',
                label: `${t(labels.visitors)} (${comparePeriodLabel})`,
                data: resolveComparePoints(data.compare.sessions),
                borderWidth: 2,
                backgroundColor: '#f15bb5',
                borderColor: '#f15bb5',
                order: 2,
              },
            ]
          : []),
      ],
    };
  }, [
    activeMetric,
    colors,
    comparePeriodLabel,
    data,
    dateLocale,
    labels,
    maxDate,
    metricMeta,
    minDate,
    t,
    unit,
  ]);

  const renderXLabel = useCallback(renderDateLabels(unit, locale), [unit, locale]);

  if (chartType === 'line') {
    return (
      <LineAreaChart
        {...props}
        chartData={lineChartData}
        unit={unit}
        minDate={minDate}
        maxDate={maxDate}
        renderXLabel={renderXLabel}
        renderYLabel={metricMeta.renderY}
        formatTooltipValue={metricMeta.formatValue}
        suggestedMax={metricMeta.suggestedMax}
        height="400px"
      />
    );
  }

  return (
    <BarChart
      {...props}
      onBarClick={onBarClick}
      chartData={barChartData}
      unit={unit}
      minDate={minDate}
      maxDate={maxDate}
      renderXLabel={renderXLabel}
      renderYLabel={metricMeta.renderY}
      height="400px"
    />
  );
}
