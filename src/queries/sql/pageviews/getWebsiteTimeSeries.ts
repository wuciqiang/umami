import clickhouse from '@/lib/clickhouse';
import { getPassiveEventsSqlList } from '@/lib/bots';
import { EVENT_TYPE } from '@/lib/constants';
import { CLICKHOUSE, PRISMA, runQuery } from '@/lib/db';
import prisma from '@/lib/prisma';
import type { QueryFilters } from '@/lib/types';
import { getPageviewStats } from './getPageviewStats';
import { getSessionStats } from '../sessions/getSessionStats';

const FUNCTION_NAME = 'getWebsiteTimeSeries';

export interface TimeSeriesPoint {
  x: string;
  y: number;
}

export interface WebsiteTimeSeries {
  pageviews: TimeSeriesPoint[];
  sessions: TimeSeriesPoint[];
  series: {
    visitors: TimeSeriesPoint[];
    visits: TimeSeriesPoint[];
    pageviews: TimeSeriesPoint[];
    bounceRate: TimeSeriesPoint[];
    visitDuration: TimeSeriesPoint[];
  };
}

interface RawBucketRow {
  x: string;
  pageviews: number | string;
  visitors: number | string;
  visits: number | string;
  bounces: number | string;
  totaltime: number | string;
}

export async function getWebsiteTimeSeries(
  ...args: [websiteId: string, filters: QueryFilters]
): Promise<WebsiteTimeSeries> {
  return runQuery({
    [PRISMA]: () => relationalQuery(...args),
    [CLICKHOUSE]: () => clickhouseQuery(...args),
  });
}

async function relationalQuery(
  websiteId: string,
  filters: QueryFilters,
): Promise<WebsiteTimeSeries> {
  const { timezone = 'utc', unit = 'day', excludeBounce } = filters;
  const { getDateSQL, getTimestampDiffSQL, parseFilters, rawQuery } = prisma;
  const { filterQuery, cohortQuery, excludeBounceQuery, joinSessionQuery, queryParams } =
    parseFilters({
      ...filters,
      websiteId,
    });

  const passiveList = getPassiveEventsSqlList();

  const rows: RawBucketRow[] = await rawQuery(
    `
    select
      t.x,
      cast(coalesce(sum(t.c), 0) as bigint) as "pageviews",
      count(distinct t.session_id) as "visitors",
      count(distinct t.visit_id) as "visits",
      ${excludeBounce ? '0' : 'coalesce(sum(case when t.c = 1 and t.has_custom_event = 0 then 1 else 0 end), 0)'} as "bounces",
      cast(coalesce(sum(${getTimestampDiffSQL('t.min_time', 't.max_time')}), 0) as bigint) as "totaltime"
    from (
      select
        ${getDateSQL('website_event.created_at', unit, timezone)} as "x",
        website_event.session_id,
        website_event.visit_id,
        sum(case when website_event.event_type NOT IN (2, 5) then 1 else 0 end) as "c",
        min(case when website_event.event_type NOT IN (2, 5) then website_event.created_at end) as "min_time",
        max(case when website_event.event_type NOT IN (2, 5) then website_event.created_at end) as "max_time",
        max(case when website_event.event_type = ${EVENT_TYPE.customEvent} and coalesce(website_event.event_name, '') not in (${passiveList}) then 1 else 0 end) as "has_custom_event"
      from website_event
      ${cohortQuery}
      ${excludeBounceQuery}
      ${joinSessionQuery}
      where website_event.website_id = {{websiteId::uuid}}
        and website_event.created_at between {{startDate}} and {{endDate}}
        and website_event.event_type != ${EVENT_TYPE.performance}
        ${filterQuery}
      group by 1, 2, 3
      having sum(case when website_event.event_type NOT IN (2, 5) then 1 else 0 end) > 0
    ) as t
    group by t.x
    order by t.x
    `,
    queryParams,
    FUNCTION_NAME,
  );

  const pageviews: TimeSeriesPoint[] = [];
  const visitors: TimeSeriesPoint[] = [];
  const visits: TimeSeriesPoint[] = [];
  const bounceRate: TimeSeriesPoint[] = [];
  const visitDuration: TimeSeriesPoint[] = [];

  for (const row of rows || []) {
    const pv = Number(row.pageviews || 0);
    const uv = Number(row.visitors || 0);
    const vs = Number(row.visits || 0);
    const bn = Math.min(vs, Number(row.bounces || 0));
    const tt = Math.max(0, Number(row.totaltime || 0));

    pageviews.push({ x: row.x, y: pv });
    visitors.push({ x: row.x, y: uv });
    visits.push({ x: row.x, y: vs });
    bounceRate.push({ x: row.x, y: vs > 0 ? Math.round((bn / vs) * 1000) / 10 : 0 });
    visitDuration.push({ x: row.x, y: vs > 0 ? Math.round(tt / vs) : 0 });
  }

  return {
    pageviews,
    sessions: visitors,
    series: {
      visitors,
      visits,
      pageviews,
      bounceRate,
      visitDuration,
    },
  };
}

async function clickhouseQuery(
  websiteId: string,
  filters: QueryFilters,
): Promise<WebsiteTimeSeries> {
  const [pageviews, sessions] = await Promise.all([
    getPageviewStats(websiteId, filters),
    getSessionStats(websiteId, filters),
  ]);

  return {
    pageviews,
    sessions,
    series: {
      visitors: sessions,
      visits: sessions,
      pageviews,
      bounceRate: [],
      visitDuration: [],
    },
  };
}
