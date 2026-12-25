import { getPassiveEventsSqlList } from '@/lib/bots';
import clickhouse from '@/lib/clickhouse';
import { EVENT_TYPE } from '@/lib/constants';
import { CLICKHOUSE, PRISMA, runQuery } from '@/lib/db';
import prisma from '@/lib/prisma';
import type { QueryFilters } from '@/lib/types';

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

function formatTimeSeriesRows(rows: RawBucketRow[] = []): WebsiteTimeSeries {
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

/**
 * Returns all 5 headline metrics as aligned time series in a single DB query:
 * visitors, visits, pageviews, bounceRate (%), and visitDuration (seconds),
 * while preserving the legacy `pageviews` and `sessions` top-level fields.
 *
 * Visit-level metrics (visits, bounces, visitDuration) are aggregated across
 * the whole visit first and attributed to the visit's first pageview bucket so
 * active custom events firing in a later bucket are never dropped.
 */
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
    with visit_events as (
      select
        website_event.session_id,
        website_event.visit_id,
        website_event.event_type,
        website_event.event_name,
        website_event.created_at
      from website_event
      ${cohortQuery}
      ${excludeBounceQuery}
      ${joinSessionQuery}
      where website_event.website_id = {{websiteId::uuid}}
        and website_event.created_at between {{startDate}} and {{endDate}}
        and website_event.event_type != ${EVENT_TYPE.performance}
        ${filterQuery}
    ),
    visit_summary as (
      select
        session_id,
        visit_id,
        ${getDateSQL('min(case when event_type NOT IN (2, 5) then created_at end)', unit, timezone)} as "entry_x",
        sum(case when event_type NOT IN (2, 5) then 1 else 0 end) as "c",
        min(case when event_type NOT IN (2, 5) or (event_type = ${EVENT_TYPE.customEvent} and coalesce(event_name, '') not in (${passiveList})) then created_at end) as "min_time",
        max(case when event_type NOT IN (2, 5) or (event_type = ${EVENT_TYPE.customEvent} and coalesce(event_name, '') not in (${passiveList})) then created_at end) as "max_time",
        max(case when event_type = ${EVENT_TYPE.customEvent} and coalesce(event_name, '') not in (${passiveList}) then 1 else 0 end) as "has_custom_event"
      from visit_events
      group by 1, 2
      having sum(case when event_type NOT IN (2, 5) then 1 else 0 end) > 0
    ),
    bucket_pv as (
      select
        ${getDateSQL('created_at', unit, timezone)} as "x",
        count(*) as "pageviews",
        count(distinct session_id) as "visitors"
      from visit_events
      where event_type NOT IN (2, 5)
      group by 1
    ),
    bucket_visits as (
      select
        entry_x as "x",
        count(distinct visit_id) as "visits",
        ${excludeBounce ? '0' : 'coalesce(sum(case when c = 1 and has_custom_event = 0 then 1 else 0 end), 0)'} as "bounces",
        cast(coalesce(sum(${getTimestampDiffSQL('min_time', 'max_time')}), 0) as bigint) as "totaltime"
      from visit_summary
      group by 1
    )
    select
      p.x,
      cast(coalesce(p.pageviews, 0) as bigint) as "pageviews",
      cast(coalesce(p.visitors, 0) as bigint) as "visitors",
      cast(coalesce(v.visits, 0) as bigint) as "visits",
      cast(coalesce(v.bounces, 0) as bigint) as "bounces",
      cast(coalesce(v.totaltime, 0) as bigint) as "totaltime"
    from bucket_pv p
    left join bucket_visits v on v.x = p.x
    order by p.x
    `,
    queryParams,
    FUNCTION_NAME,
  );

  return formatTimeSeriesRows(rows);
}

async function clickhouseQuery(
  websiteId: string,
  filters: QueryFilters,
): Promise<WebsiteTimeSeries> {
  const { timezone = 'utc', unit = 'day', excludeBounce } = filters;
  const { getDateSQL, parseFilters, rawQuery } = clickhouse;
  const { filterQuery, cohortQuery, excludeBounceQuery, queryParams } = parseFilters({
    ...filters,
    websiteId,
  });

  const passiveList = getPassiveEventsSqlList();
  const activeEventCond = `event_type NOT IN (2, 5) or (event_type = ${EVENT_TYPE.customEvent} and event_name not in (${passiveList}))`;

  const rows: RawBucketRow[] = await rawQuery(
    `
    select
      p.x as x,
      p.pageviews as pageviews,
      p.visitors as visitors,
      ifNull(v.visits, 0) as visits,
      ifNull(v.bounces, 0) as bounces,
      ifNull(v.totaltime, 0) as totaltime
    from (
      select
        ${getDateSQL('created_at', unit, timezone)} as x,
        count(*) as pageviews,
        uniq(session_id) as visitors
      from website_event
      ${cohortQuery}
      ${excludeBounceQuery}
      where website_id = {websiteId:UUID}
        and created_at between {startDate:DateTime64} and {endDate:DateTime64}
        and event_type NOT IN (2, 5)
        ${filterQuery}
      group by x
    ) as p
    left join (
      select
        s.entry_x as x,
        uniq(s.visit_id) as visits,
        ${excludeBounce ? '0' : 'sumIf(1, s.c = 1 and s.has_custom_event = 0)'} as bounces,
        sum(s.max_time - s.min_time) as totaltime
      from (
        select
          session_id,
          visit_id,
          ${getDateSQL('minIf(created_at, event_type NOT IN (2, 5))', unit, timezone)} as entry_x,
          sumIf(1, event_type NOT IN (2, 5)) as c,
          minIf(created_at, ${activeEventCond}) as min_time,
          maxIf(created_at, ${activeEventCond}) as max_time,
          max(if(event_type = ${EVENT_TYPE.customEvent} and event_name not in (${passiveList}), 1, 0)) as has_custom_event
        from website_event
        ${cohortQuery}
        ${excludeBounceQuery}
        where website_id = {websiteId:UUID}
          and created_at between {startDate:DateTime64} and {endDate:DateTime64}
          and event_type != ${EVENT_TYPE.performance}
          ${filterQuery}
        group by session_id, visit_id
        having c > 0
      ) as s
      group by s.entry_x
    ) as v on v.x = p.x
    order by p.x
    `,
    queryParams,
    FUNCTION_NAME,
  );

  return formatTimeSeriesRows(rows);
}
