import { afterEach, describe, expect, test, vi } from 'vitest';

const parseFiltersResult = {
  queryParams: { websiteId: 'website-1' },
  filterQuery: '',
  joinSessionQuery: '',
  cohortQuery: '',
  excludeBounceQuery: '',
};

async function loadModule(mode: 'prisma' | 'clickhouse' = 'prisma') {
  vi.resetModules();

  const sampleRows = [
    {
      x: '2026-12-16T10:00:00Z',
      pageviews: '25',
      visitors: '10',
      visits: '12',
      bounces: '3',
      totaltime: '720',
    },
  ];
  const prismaRawQuery = vi.fn().mockResolvedValue(sampleRows);
  const prismaParseFilters = vi.fn().mockReturnValue(parseFiltersResult);
  const clickhouseRawQuery = vi.fn().mockResolvedValue(sampleRows);
  const clickhouseParseFilters = vi.fn().mockReturnValue(parseFiltersResult);

  vi.doMock('@/lib/db', () => ({
    CLICKHOUSE: 'clickhouse',
    PRISMA: 'prisma',
    runQuery: vi.fn((queries: Record<string, () => unknown>) => queries[mode]()),
  }));

  vi.doMock('@/lib/prisma', () => ({
    default: {
      rawQuery: prismaRawQuery,
      parseFilters: prismaParseFilters,
      getDateSQL: vi.fn().mockReturnValue("to_char(created_at, 'YYYY-MM-DD')"),
      getTimestampDiffSQL: vi.fn().mockReturnValue('extract(epoch from (max_time - min_time))'),
    },
  }));

  vi.doMock('@/lib/clickhouse', () => ({
    default: {
      rawQuery: clickhouseRawQuery,
      parseFilters: clickhouseParseFilters,
      getDateSQL: vi.fn((field: string) => `formatDateTime(date_trunc('hour', ${field}), '%Y-%m-%d %H:00:00')`),
    },
  }));

  const mod = await import('./getWebsiteTimeSeries');
  return {
    getWebsiteTimeSeries: mod.getWebsiteTimeSeries,
    prismaRawQuery,
    prismaParseFilters,
    clickhouseRawQuery,
    clickhouseParseFilters,
  };
}

afterEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

describe('getWebsiteTimeSeries', () => {
  test('postgres aggregates visit-level metrics before bucketing so cross-bucket active custom events are preserved', async () => {
    const { getWebsiteTimeSeries, prismaRawQuery } = await loadModule('prisma');
    const res = await getWebsiteTimeSeries('website-1', {
      unit: 'hour',
      timezone: 'Asia/Shanghai',
      excludeBots: true,
    });

    expect(prismaRawQuery).toHaveBeenCalledTimes(1);
    const [sql] = prismaRawQuery.mock.calls[0];
    expect(sql).toContain('with visit_events as (');
    expect(sql).toContain('visit_summary as (');
    expect(sql).toContain('as "entry_x"');
    expect(sql).toContain("'page_scroll_depth', 'web_vitals'");

    expect(res.pageviews).toEqual([{ x: '2026-12-16T10:00:00Z', y: 25 }]);
    expect(res.sessions).toEqual([{ x: '2026-12-16T10:00:00Z', y: 10 }]);
    expect(res.series.visitors).toEqual([{ x: '2026-12-16T10:00:00Z', y: 10 }]);
    expect(res.series.visits).toEqual([{ x: '2026-12-16T10:00:00Z', y: 12 }]);
    expect(res.series.pageviews).toEqual([{ x: '2026-12-16T10:00:00Z', y: 25 }]);
    expect(res.series.bounceRate).toEqual([{ x: '2026-12-16T10:00:00Z', y: 25 }]);
    expect(res.series.visitDuration).toEqual([{ x: '2026-12-16T10:00:00Z', y: 60 }]);
  });

  test('clickhouse computes real visits, bounceRate, and visitDuration while excluding passive events', async () => {
    const { getWebsiteTimeSeries, clickhouseRawQuery } = await loadModule('clickhouse');
    const res = await getWebsiteTimeSeries('website-1', {
      unit: 'hour',
      timezone: 'Asia/Shanghai',
      excludeBots: true,
    });

    expect(clickhouseRawQuery).toHaveBeenCalledTimes(1);
    const [sql] = clickhouseRawQuery.mock.calls[0];
    expect(sql).toContain("event_name not in ('page_scroll_depth', 'web_vitals')");
    expect(sql).toContain('as entry_x');
    expect(sql).toContain('uniq(s.visit_id) as visits');

    expect(res.series.visits).toEqual([{ x: '2026-12-16T10:00:00Z', y: 12 }]);
    expect(res.series.bounceRate).toEqual([{ x: '2026-12-16T10:00:00Z', y: 25 }]);
    expect(res.series.visitDuration).toEqual([{ x: '2026-12-16T10:00:00Z', y: 60 }]);
  });
});
