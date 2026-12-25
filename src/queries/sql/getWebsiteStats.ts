import clickhouse from '@/lib/clickhouse';
import { getPassiveEventsSqlList } from '@/lib/bots';
import { EVENT_TYPE } from '@/lib/constants';
import { CLICKHOUSE, PRISMA, runQuery } from '@/lib/db';
import prisma from '@/lib/prisma';
import type { QueryFilters } from '@/lib/types';

const FUNCTION_NAME = 'getWebsiteStats';

export interface WebsiteStatsData {
  pageviews: number;
  visitors: number;
  visits: number;
  bounces: number;
  totaltime: number;
}

export async function getWebsiteStats(
  ...args: [websiteId: string, filters: QueryFilters]
): Promise<WebsiteStatsData[]> {
  return runQuery({
    [PRISMA]: () => relationalQuery(...args),
    [CLICKHOUSE]: () => clickhouseQuery(...args),
  });
}

async function relationalQuery(
  websiteId: string,
  filters: QueryFilters,
): Promise<WebsiteStatsData[]> {
  const { getTimestampDiffSQL, parseFilters, rawQuery } = prisma;
  const { filterQuery, joinSessionQuery, cohortQuery, excludeBounceQuery, queryParams } =
    parseFilters({
      ...filters,
      websiteId,
    });

  const { excludeBounce } = filters;
  const passiveList = getPassiveEventsSqlList();

  return rawQuery(
    `
    select
      cast(coalesce(sum(t.c), 0) as bigint) as "pageviews",
      count(distinct t.session_id) as "visitors",
      count(distinct t.visit_id) as "visits",
      ${excludeBounce ? '0' : 'coalesce(sum(case when t.c = 1 and t.has_custom_event = 0 then 1 else 0 end), 0)'} as "bounces",
      cast(coalesce(sum(${getTimestampDiffSQL('t.min_time', 't.max_time')}), 0) as bigint) as "totaltime"
    from (
      select
        website_event.session_id,
        website_event.visit_id,
        sum(case when website_event.event_type NOT IN (2, 5) then 1 else 0 end) as "c",
        min(case when website_event.event_type NOT IN (2, 5) or (website_event.event_type = ${EVENT_TYPE.customEvent} and coalesce(website_event.event_name, '') not in (${passiveList})) then website_event.created_at end) as "min_time",
        max(case when website_event.event_type NOT IN (2, 5) or (website_event.event_type = ${EVENT_TYPE.customEvent} and coalesce(website_event.event_name, '') not in (${passiveList})) then website_event.created_at end) as "max_time",
        max(case when website_event.event_type = ${EVENT_TYPE.customEvent} and coalesce(website_event.event_name, '') not in (${passiveList}) then 1 else 0 end) as "has_custom_event"
      from website_event
      ${cohortQuery}
      ${excludeBounceQuery}
      ${joinSessionQuery}
      where website_event.website_id = {{websiteId::uuid}}
        and website_event.created_at between {{startDate}} and {{endDate}}
        and website_event.event_type != ${EVENT_TYPE.performance}
        ${filterQuery}
      group by 1, 2
      having sum(case when website_event.event_type NOT IN (2, 5) then 1 else 0 end) > 0
    ) as t
    `,
    queryParams,
    FUNCTION_NAME,
  ).then(result => result?.[0]);
}

async function clickhouseQuery(
  websiteId: string,
  filters: QueryFilters,
): Promise<WebsiteStatsData[]> {
  const { rawQuery, parseFilters } = clickhouse;
  const { filterQuery, cohortQuery, excludeBounceQuery, queryParams } = parseFilters({
    ...filters,
    websiteId,
  });

  const { excludeBounce } = filters;
  const passiveList = getPassiveEventsSqlList();
  const bounceQuery = excludeBounce
    ? '0'
    : 'sumIf(1, t.c = 1 and t.has_custom_event = 0)';
  const activeEventCond = `event_type NOT IN (2, 5) or (event_type = ${EVENT_TYPE.customEvent} and event_name not in (${passiveList}))`;

  // Query raw website_event in a single pass so passive telemetry events mixed
  // into the same hour as active events never inflate visit duration and
  // non-hour-aligned timezone windows (e.g. Asia/Kolkata) match time series exactly.
  const sql = `
    select
      sum(t.c) as "pageviews",
      uniq(t.session_id) as "visitors",
      uniq(t.visit_id) as "visits",
      ${bounceQuery} as "bounces",
      sum(max_time-min_time) as "totaltime"
    from (
      select
        session_id,
        visit_id,
        sumIf(1, event_type NOT IN (2, 5)) c,
        minIf(created_at, ${activeEventCond}) min_time,
        maxIf(created_at, ${activeEventCond}) max_time,
        max(if(event_type = ${EVENT_TYPE.customEvent} and event_name not in (${passiveList}), 1, 0)) has_custom_event
      from website_event
      ${cohortQuery}
      ${excludeBounceQuery}
      where website_id = {websiteId:UUID}
        and created_at between {startDate:DateTime64} and {endDate:DateTime64}
        and event_type != ${EVENT_TYPE.performance}
        ${filterQuery}
      group by session_id, visit_id
      having c > 0
    ) as t
    `;

  return rawQuery(sql, queryParams, FUNCTION_NAME).then(result => result?.[0]);
}
