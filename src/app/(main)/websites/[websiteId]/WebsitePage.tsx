'use client';
import { Column, Row } from '@umami/react-zen';
import { useEffect, useState } from 'react';
import { ExpandedViewModal } from '@/app/(main)/websites/[websiteId]/ExpandedViewModal';
import { Panel } from '@/components/common/Panel';
import { useDateRange, useMessages } from '@/components/hooks';
import { DialogButton } from '@/components/input/DialogButton';
import { UnitFilter } from '@/components/input/UnitFilter';
import type { ChartVariant } from '@/components/metrics/PageviewsChart';
import type { AnnotationRange } from '@/lib/annotations';
import { AnnotationsButton } from './annotations/AnnotationsButton';
import { AnnotationsModal } from './annotations/AnnotationsModal';
import { WebsiteChart } from './WebsiteChart';
import { WebsiteControls } from './WebsiteControls';
import { type WebsiteMetricKey, WebsiteMetricsBar } from './WebsiteMetricsBar';
import { WebsitePanels } from './WebsitePanels';

const CHART_TYPE_KEY = 'umami.chart-type';
const OVERLAY_VIEWS_KEY = 'umami.overlay-views';

export function WebsitePage({ websiteId }: { websiteId: string }) {
  const { t, labels } = useMessages();
  const { hasCompare } = useDateRange();
  const [annotationRange, setAnnotationRange] = useState<AnnotationRange | null>(null);
  const [activeMetric, setActiveMetric] = useState<WebsiteMetricKey>('visitors');
  const [chartType, setChartType] = useState<ChartVariant>('line');
  const [overlayViews, setOverlayViews] = useState(false);

  useEffect(() => {
    try {
      const savedType = localStorage.getItem(CHART_TYPE_KEY);
      if (savedType === 'line' || savedType === 'bar') {
        setChartType(savedType);
      }
      const savedOverlay = localStorage.getItem(OVERLAY_VIEWS_KEY);
      if (savedOverlay === 'true') {
        setOverlayViews(true);
      }
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const handleChartTypeChange = (next: ChartVariant) => {
    setChartType(next);
    try {
      localStorage.setItem(CHART_TYPE_KEY, next);
    } catch {
      /* ignore */
    }
  };

  const handleOverlayToggle = () => {
    setOverlayViews(prev => {
      const next = !prev;
      try {
        localStorage.setItem(OVERLAY_VIEWS_KEY, String(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  return (
    <Column gap>
      <WebsiteControls
        websiteId={websiteId}
        allowBounceFilter={true}
        allowCompareToggle={true}
      />
      <WebsiteMetricsBar
        websiteId={websiteId}
        compareMode={hasCompare}
        showChange={true}
        activeMetric={activeMetric}
        onMetricSelect={setActiveMetric}
      />
      <Panel minHeight="520px">
        <Row justifyContent="space-between" alignItems="center" wrap="wrap" gap="3">
          <Row alignItems="center" gap="2">
            <div
              role="group"
              aria-label={t(labels.chart)}
              style={{
                display: 'inline-flex',
                padding: '3px',
                borderRadius: '8px',
                border: '1px solid var(--base-color-4, #e5e7eb)',
                background: 'var(--base-color-2, rgba(0, 0, 0, 0.03))',
                gap: '2px',
              }}
            >
              {(['line', 'bar'] as const).map(variant => {
                const selected = chartType === variant;
                return (
                  <button
                    key={variant}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleChartTypeChange(variant)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      height: '30px',
                      padding: '0 10px',
                      borderRadius: '6px',
                      border: 'none',
                      cursor: 'pointer',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      background: selected ? 'var(--base-color-1, #ffffff)' : 'transparent',
                      color: selected ? '#2680eb' : 'var(--font-color-2, #6b7280)',
                      boxShadow: selected ? '0 1px 2px rgba(0, 0, 0, 0.08)' : 'none',
                      transition: 'background-color 150ms ease, color 150ms ease',
                    }}
                  >
                    {variant === 'line' ? (
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path
                          d="M2 11.5 5.5 8l3 2L14 4.5"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path
                          d="M3 13V8.5M8 13V4.5M13 13V6.5"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                    <span>{variant === 'line' ? t(labels.lineChart) : t(labels.barChart)}</span>
                  </button>
                );
              })}
            </div>
            {chartType === 'line' && activeMetric === 'visitors' && (
              <button
                type="button"
                aria-pressed={overlayViews}
                onClick={handleOverlayToggle}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  height: '32px',
                  padding: '0 10px',
                  borderRadius: '8px',
                  border: overlayViews
                    ? '1px solid rgba(14, 165, 233, 0.45)'
                    : '1px solid var(--base-color-4, #e5e7eb)',
                  background: overlayViews ? 'rgba(14, 165, 233, 0.08)' : 'transparent',
                  color: overlayViews ? '#0284c7' : 'var(--font-color-2, #6b7280)',
                  fontSize: '12.5px',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 150ms ease',
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: '10px',
                    height: '2px',
                    borderTop: '2px dashed currentColor',
                  }}
                />
                <span>{t(labels.overlayViews)}</span>
              </button>
            )}
          </Row>
          <UnitFilter />
        </Row>
        <WebsiteChart
          websiteId={websiteId}
          compareMode={hasCompare}
          chartType={chartType}
          activeMetric={activeMetric}
          overlayViews={overlayViews}
          showAnnotations
          allowBarDrill
          onAnnotationMoreClick={setAnnotationRange}
          legendActions={<AnnotationsButton websiteId={websiteId} />}
        />
      </Panel>
      <WebsitePanels websiteId={websiteId} />
      <ExpandedViewModal websiteId={websiteId} />
      <DialogButton
        isOpen={!!annotationRange}
        onOpenChange={isOpen => !isOpen && setAnnotationRange(null)}
        title={null}
        width="800px"
      >
        {({ close }) =>
          annotationRange && (
            <AnnotationsModal
              websiteId={websiteId}
              range={annotationRange}
              onClose={() => {
                close();
                setAnnotationRange(null);
              }}
            />
          )
        }
      </DialogButton>
    </Column>
  );
}
