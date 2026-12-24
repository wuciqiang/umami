import { getCompareDate } from '@/lib/date';
import { getQueryFilters, parseRequest } from '@/lib/request';
import { json, unauthorized } from '@/lib/response';
import { filterParams, withDateRange } from '@/lib/schema';
import { canViewWebsiteSection } from '@/permissions';
import { getWebsiteTimeSeries } from '@/queries/sql';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ websiteId: string }> },
) {
  const schema = withDateRange({
    ...filterParams,
  });

  const { auth, query, error } = await parseRequest(request, schema);

  if (error) {
    return error();
  }

  const { websiteId } = await params;

  if (!(await canViewWebsiteSection(auth, websiteId, ['overview', 'compare']))) {
    return unauthorized();
  }

  const filters = await getQueryFilters(query, websiteId);

  const current = await getWebsiteTimeSeries(websiteId, filters);

  if (filters.compare) {
    const compareResult = getCompareDate(filters.compare, filters.startDate, filters.endDate);
    const { startDate: compareStartDate, endDate: compareEndDate } =
      compareResult.startDate && compareResult.endDate
        ? compareResult
        : getCompareDate('prev', filters.startDate, filters.endDate);

    const compare = await getWebsiteTimeSeries(websiteId, {
      ...filters,
      startDate: compareStartDate,
      endDate: compareEndDate,
    });

    return json({
      pageviews: current.pageviews,
      sessions: current.sessions,
      series: current.series,
      startDate: filters.startDate,
      endDate: filters.endDate,
      compare: {
        pageviews: compare.pageviews,
        sessions: compare.sessions,
        series: compare.series,
        startDate: compareStartDate,
        endDate: compareEndDate,
      },
    });
  }

  return json({
    pageviews: current.pageviews,
    sessions: current.sessions,
    series: current.series,
  });
}
