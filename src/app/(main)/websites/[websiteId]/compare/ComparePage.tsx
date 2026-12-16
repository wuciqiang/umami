'use client';
import { Column } from '@umami/react-zen';
import { useState } from 'react';
import { WebsiteChart } from '@/app/(main)/websites/[websiteId]/WebsiteChart';
import { WebsiteControls } from '@/app/(main)/websites/[websiteId]/WebsiteControls';
import {
  type WebsiteMetricKey,
  WebsiteMetricsBar,
} from '@/app/(main)/websites/[websiteId]/WebsiteMetricsBar';
import { Panel } from '@/components/common/Panel';
import { CompareTables } from './CompareTables';

export function ComparePage({ websiteId }: { websiteId: string }) {
  const [activeMetric, setActiveMetric] = useState<WebsiteMetricKey>('visitors');

  return (
    <Column gap>
      <WebsiteControls websiteId={websiteId} allowCompare={true} />
      <WebsiteMetricsBar
        websiteId={websiteId}
        compareMode={true}
        showChange={true}
        activeMetric={activeMetric}
        onMetricSelect={setActiveMetric}
      />
      <Panel minHeight="520px">
        <WebsiteChart websiteId={websiteId} compareMode={true} activeMetric={activeMetric} />
      </Panel>
      <CompareTables websiteId={websiteId} />
    </Column>
  );
}
