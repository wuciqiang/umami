import { useTheme } from '@umami/react-zen';
import { memo, useCallback, useMemo, useState } from 'react';
import { Chart, type ChartProps } from '@/components/charts/Chart';
import { ChartTooltip, type ChartTooltipItem } from '@/components/charts/ChartTooltip';
import { useLocale } from '@/components/hooks';
import { renderNumberLabels } from '@/lib/charts';
import { getThemeColors } from '@/lib/colors';
import { DATE_FORMATS, formatDate, parseBackendDate } from '@/lib/date';
import { formatLongNumber } from '@/lib/format';

const MemoChart = memo(Chart);

const dateFormats: Record<string, string> = {
  millisecond: 'T',
  second: 'pp',
  minute: 'p',
  hour: 'p - PP',
  day: 'PPPP',
  week: 'PPPP',
  month: 'LLLL yyyy',
  quarter: 'qqq',
  year: 'yyyy',
};

const crosshairPlugin = {
  id: 'plausibleCrosshair',
  afterDatasetsDraw(chart: any) {
    const active = chart.tooltip?.getActiveElements?.();
    if (!active?.length) return;
    const x = active[0].element?.x;
    const { top, bottom } = chart.chartArea || {};
    if (!Number.isFinite(x) || !Number.isFinite(top) || !Number.isFinite(bottom)) return;
    const ctx = chart.ctx;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.moveTo(x, top);
    ctx.lineTo(x, bottom);
    ctx.stroke();
    ctx.restore();
  },
};

export interface LineAreaChartProps extends Omit<ChartProps, 'type'> {
  unit?: string;
  renderXLabel?: (label: string, index: number, values: any[]) => string;
  renderYLabel?: (label: string, index: number, values: any[]) => string;
  formatTooltipValue?: (value: number) => string;
  XAxisType?: string;
  YAxisType?: string;
  minDate?: Date;
  maxDate?: Date;
  suggestedMax?: number;
}

interface TooltipState {
  title: string;
  items: ChartTooltipItem[];
}

function LineAreaChartComponent({
  chartData,
  renderXLabel,
  renderYLabel,
  formatTooltipValue,
  unit = 'day',
  XAxisType = 'timeseries',
  YAxisType = 'linear',
  minDate,
  maxDate,
  suggestedMax,
  ...props
}: LineAreaChartProps) {
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const { theme } = useTheme();
  const { locale } = useLocale();
  const { colors } = useMemo(() => getThemeColors(theme), [theme]);

  const chartOptions: any = useMemo(() => {
    return {
      __id: Date.now(),
      interaction: {
        mode: 'index',
        intersect: false,
      },
      elements: {
        line: {
          tension: 0.28,
          cubicInterpolationMode: 'monotone',
          borderCapStyle: 'round',
          borderJoinStyle: 'round',
        },
        point: {
          radius: (ctx: any) => {
            const list = ctx?.dataset?.data;
            const i = ctx?.dataIndex;
            if (!Array.isArray(list) || typeof i !== 'number') return 0;
            const cur = list[i]?.y;
            if (cur === null || cur === undefined) return 0;
            const prev = list[i - 1]?.y;
            const next = list[i + 1]?.y;
            const isolated =
              (prev === null || prev === undefined) && (next === null || next === undefined);
            return isolated ? 3.5 : 0;
          },
          hitRadius: 12,
          hoverRadius: 5,
          hoverBackgroundColor: theme === 'dark' ? '#18181b' : '#ffffff',
          hoverBorderWidth: 2.5,
        },
      },
      scales: {
        x: {
          type: XAxisType,
          min: formatDate(minDate, DATE_FORMATS[unit], locale),
          max: formatDate(maxDate, DATE_FORMATS[unit], locale),
          offset: false,
          time: {
            unit,
          },
          grid: {
            display: false,
          },
          border: {
            color: colors.chart.line,
          },
          ticks: {
            color: colors.chart.text,
            autoSkip: true,
            maxTicksLimit: 12,
            maxRotation: 0,
            padding: 8,
            callback: renderXLabel,
          },
        },
        y: {
          type: YAxisType,
          min: 0,
          suggestedMax,
          beginAtZero: true,
          grid: {
            color: theme === 'dark' ? 'rgba(255, 255, 255, 0.06)' : 'rgba(15, 23, 42, 0.06)',
          },
          border: {
            display: false,
          },
          ticks: {
            color: colors.chart.text,
            padding: 8,
            maxTicksLimit: 6,
            callback: renderYLabel || renderNumberLabels,
          },
        },
      },
    };
  }, [
    colors,
    theme,
    unit,
    renderXLabel,
    renderYLabel,
    minDate,
    maxDate,
    locale,
    XAxisType,
    YAxisType,
    suggestedMax,
  ]);

  const handleTooltip = useCallback(
    ({ tooltip }: { tooltip: any }) => {
      const { opacity, labelColors, dataPoints } = tooltip;
      if (!opacity || !dataPoints?.length) {
        setTooltip(prev => (prev ? null : prev));
        return;
      }

      const primaryDate = dataPoints[0].raw?.x || dataPoints[0].raw?.d || dataPoints[0].raw;
      const parsedPrimary = parseBackendDate(primaryDate);
      const title = Number.isNaN(parsedPrimary.getTime())
        ? String(primaryDate ?? '')
        : formatDate(parsedPrimary, dateFormats[unit] || 'PPPP', locale);
      const items: ChartTooltipItem[] = dataPoints.map((dp: any, idx: number) => {
        const val = Number(dp.raw?.y ?? dp.parsed?.y ?? 0);
        const rawLabel = dp.dataset?.label || '';
        const compareDate = dp.raw?.d;
        const hasDifferentDate = Boolean(compareDate && dp.raw?.x && compareDate !== dp.raw.x);
        const parsedCompare = hasDifferentDate ? parseBackendDate(compareDate) : null;
        const itemLabel =
          hasDifferentDate && parsedCompare && !Number.isNaN(parsedCompare.getTime())
            ? `${rawLabel.replace(/\s*\([^)]*\)$/, '')} (${formatDate(
                parsedCompare,
                dateFormats[unit] || 'PP',
                locale,
              )})`
            : rawLabel;
        return {
          color: labelColors?.[idx]?.borderColor || dp.dataset?.borderColor,
          label: itemLabel,
          value: formatTooltipValue ? formatTooltipValue(val) : formatLongNumber(val),
        };
      });

      setTooltip(prev => {
        if (
          prev?.title === title &&
          prev.items.length === items.length &&
          prev.items.every(
            (it, i) => it.label === items[i].label && it.value === items[i].value,
          )
        ) {
          return prev;
        }
        return { title, items };
      });
    },
    [formatTooltipValue, locale, unit],
  );

  return (
    <>
      <MemoChart
        {...props}
        type="line"
        chartData={chartData}
        chartOptions={chartOptions}
        plugins={[crosshairPlugin]}
        onTooltip={handleTooltip}
      />
      {tooltip && <ChartTooltip title={tooltip.title} items={tooltip.items} />}
    </>
  );
}

export const LineAreaChart = memo(LineAreaChartComponent);

LineAreaChart.displayName = 'LineAreaChart';
