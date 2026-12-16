import { afterEach, describe, expect, test, vi } from 'vitest';

const parseFiltersResult = {
  queryParams: { websiteId: 'website-1' },
  filterQuery: 'and not (coalesce(session.screen, \'\') in (\'1280x1200\'))',
  joinSessionQuery: 'inner join session on website_event.session_id = session.session_id',
  cohortQuery: '',
  excludeBounceQuery: '',
};

async function loadModule() {
  vi.resetModules();

  const prismaRawQuery = vi.fn().mockResolvedValue([
    {
      x: '2026-12-16T10:00:00Z',
      pageviews: '25',
      visitors: '10',
      visits: '12',
      bounces: '3',
      totaltime: '720',
    },
  ]);
  const prismaParseFilters = vi.fn().mockReturnValue(parseFiltersResult);

  vi.doMock('@/lib/db', () => ({
    CLICKHOUSE: 'clickhouse',
    PRISMA: 'prisma',
    runQuery: vi.fn((queries: Record<string, () => unknown>) => queries.prisma()),
  }));

  vi.doMock('@/lib/prisma', () => ({
    default: {
      rawQuery: prismaRawQuery,
      parseFilters: prismaParseFilters,
      getDateSQL: vi.fn().mockReturnValue("to_char(website_event.created_at, 'YYYY-MM-DD')"),
      getTimestampDiffSQL: vi.fn().mockReturnValue('extract(epoch from (t.max_time - t.min_time))'),
    },
  }));

  const mod = await import('./getWebsiteTimeSeries');
  return { getWebsiteTimeSeries: mod.getWebsiteTimeSeries, prismaRawQuery, prismaParseFilters };
}

afterEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
});

describe('getWebsiteTimeSeries', () => {
  test('returns backward-compatible pageviews/sessions plus full 5-metric Plausible series in a single pass', async () => {
    const { getWebsiteTimeSeries, prismaRawQuery } = await loadModule();
    const res = await getWebsiteTimeSeries('website-1', {
      unit: 'hour',
      timezone: 'Asia/Shanghai',
      excludeBots: true,
    });

    expect(prismaRawQuery).toHaveBeenCalledTimes(1);
    const [sql] = prismaRawQuery.mock.calls[0];
    expect(sql).toContain("'page_scroll_depth', 'web_vitals'");

    expect(res.pageviews).toEqual([{ x: '2026-12-16T10:00:00Z', y: 25 }]);
    expect(res.sessions).toEqual([{ x: '2026-12-16T10:00:00Z', y: 10 }]);
    expect(res.series.visitors).toEqual([{ x: '2026-12-16T10:00:00Z', y: 10 }]);
    expect(res.series.visits).toEqual([{ x: '2026-12-16T10:00:00Z', y: 12 }]);
    expect(res.series.pageviews).toEqual([{ x: '2026-12-16T10:00:00Z', y: 25 }]);
    expect(res.series.bounceRate).toEqual([{ x: '2026-12-16T10:00:00Z', y: 25 }]);
    expect(res.series.visitDuration).toEqual([{ x: '2026-12-16T10:00:00Z', y: 60 }]);
  });
});
