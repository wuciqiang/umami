import { GROUPED_DOMAINS } from './constants';

export const BOT_SCREENS = [
  '1280x1200',
  '1600x1600',
  '1600x1200',
  '800x600',
  '1280x1280',
  '1366x1366',
] as const;

/**
 * Legitimate large-tablet portrait CSS viewport sizes (e.g. iPad Pro 12.9" / 13" M4)
 * that fall inside the near-square desktop headless heuristic and must never be dropped.
 */
export const LEGITIMATE_TABLET_SCREENS = ['1024x1366', '1032x1376', '1112x1482'] as const;

export const PASSIVE_EVENTS = ['page_scroll_depth', 'web_vitals'] as const;

export const IGNORED_REFERRER_DOMAINS = [
  'checkout.stripe.com',
  'billing.stripe.com',
  'accounts.google.com',
  'appleid.apple.com',
  'login.microsoftonline.com',
  'auth.supabase.co',
] as const;

export const DIRECT_SOURCE = '__direct__';

const HEADLESS_UA_RE =
  /HeadlessChrome|PhantomJS|SlimerJS|Playwright|Puppeteer|Selenium|WebDriver|Electron\/\d/i;

/**
 * Returns true for unambiguous automated/headless browser requests that should
 * be dropped at ingestion time (in addition to `isbot(userAgent)`).
 */
export function isAutomatedClient(userAgent?: string | null, screen?: string | null): boolean {
  if (!userAgent || !userAgent.trim()) {
    return true;
  }

  if (HEADLESS_UA_RE.test(userAgent)) {
    return true;
  }

  if (screen && screen.trim() === '0x0') {
    return true;
  }

  return false;
}

/**
 * Returns true if the screen resolution matches known residential-proxy scraper
 * or randomized near-square headless viewport fingerprints.
 * Exempts real iOS/iPadOS tablets and known large-iPad portrait resolutions.
 */
export function isSuspectBotScreen(
  screen?: string | null,
  os?: string | null,
  device?: string | null,
): boolean {
  if (!screen) return false;
  const trimmed = screen.trim();
  if ((BOT_SCREENS as readonly string[]).includes(trimmed)) {
    return true;
  }
  if ((LEGITIMATE_TABLET_SCREENS as readonly string[]).includes(trimmed)) {
    return false;
  }
  const normalizedOs = (os || '').trim().toLowerCase();
  const normalizedDevice = (device || '').trim().toLowerCase();
  if (normalizedOs === 'ios' || normalizedOs === 'ipados' || normalizedDevice === 'tablet') {
    return false;
  }
  const match = /^(\d{3,4})x(\d{3,4})$/.exec(trimmed);
  if (!match) return false;
  const w = Number(match[1]);
  const h = Number(match[2]);
  return w >= 900 && w <= 1500 && h >= 1050 && h <= 1650 && Math.abs(w - h) <= 350;
}

/**
 * Postgres SQL predicate that excludes sessions matching known proxy scraper
 * screen signatures and randomized near-square headless screens, while exempting
 * legitimate iOS/iPadOS tablets and large iPad portrait viewports.
 */
export function getExcludeBotsPostgresClause(alias = 'session'): string {
  const inList = BOT_SCREENS.map(s => `'${s}'`).join(', ');
  const tabletScreens = LEGITIMATE_TABLET_SCREENS.map(s => `'${s}'`).join(', ');
  const col = `${alias}.screen`;

  return `and not coalesce((
    coalesce(${col}, '') in (${inList})
    or (
      coalesce(${col}, '') not in (${tabletScreens})
      and lower(coalesce(${alias}.os, '')) not in ('ios', 'ipados')
      and lower(coalesce(${alias}.device, '')) != 'tablet'
      and coalesce(${col}, '') ~ '^[0-9]{3,4}x[0-9]{3,4}$'
      and split_part(coalesce(${col}, ''), 'x', 1)::int between 900 and 1500
      and split_part(coalesce(${col}, ''), 'x', 2)::int between 1050 and 1650
      and abs(split_part(coalesce(${col}, ''), 'x', 1)::int - split_part(coalesce(${col}, ''), 'x', 2)::int) <= 350
    )
  ), false)`;
}

/**
 * ClickHouse SQL predicate matching the same proxy scraper screen signatures.
 */
export function getExcludeBotsClickHouseClause(alias = 'website_event'): string {
  const inList = BOT_SCREENS.map(s => `'${s}'`).join(', ');
  const tabletScreens = LEGITIMATE_TABLET_SCREENS.map(s => `'${s}'`).join(', ');
  const col = `${alias}.screen`;

  return `and not (
    ifNull(${col}, '') in (${inList})
    or (
      ifNull(${col}, '') not in (${tabletScreens})
      and lower(ifNull(${alias}.os, '')) not in ('ios', 'ipados')
      and lower(ifNull(${alias}.device, '')) != 'tablet'
      and match(ifNull(${col}, ''), '^[0-9]{3,4}x[0-9]{3,4}$')
      and toInt32OrZero(splitByChar('x', ifNull(${col}, ''))[1]) between 900 and 1500
      and toInt32OrZero(splitByChar('x', ifNull(${col}, ''))[2]) between 1050 and 1650
      and abs(toInt32OrZero(splitByChar('x', ifNull(${col}, ''))[1]) - toInt32OrZero(splitByChar('x', ifNull(${col}, ''))[2])) <= 350
    )
  )`;
}

export function isIgnoredReferrerDomain(domain?: string | null): boolean {
  if (!domain) return false;
  const clean = domain.trim().toLowerCase().replace(/^www\./, '');
  return (IGNORED_REFERRER_DOMAINS as readonly string[]).some(
    ignored => clean === ignored || clean.endsWith(`.${ignored}`),
  );
}

export function getPassiveEventsSqlList(): string {
  return PASSIVE_EVENTS.map(e => `'${e}'`).join(', ');
}

function escapeSqlLiteral(val: string): string {
  return val.replace(/'/g, "''");
}

function buildPostgresDomainMatch(cleanRef: string, pattern: string): string {
  const lit = escapeSqlLiteral(pattern.toLowerCase());
  if (lit.endsWith('.')) {
    return `${cleanRef} like '${lit}%' or ${cleanRef} like '%.${lit}%'`;
  }
  return `${cleanRef} = '${lit}' or ${cleanRef} like '%.${lit}'`;
}

function buildClickHouseDomainMatch(cleanRef: string, pattern: string): string {
  const lit = escapeSqlLiteral(pattern.toLowerCase());
  if (lit.endsWith('.')) {
    return `startsWith(${cleanRef}, '${lit}') or position(${cleanRef}, '.${lit}') > 0`;
  }
  return `${cleanRef} = '${lit}' or endsWith(${cleanRef}, '.${lit}')`;
}

/**
 * Normalizes a pageview's referrer_domain into a Plausible-style source key in Postgres:
 * - Empty, self-referral, or payment/OAuth transit domains -> '__direct__'
 * - Known search/AI/social families in GROUPED_DOMAINS -> canonical group domain
 * - All other external domains -> lowercase domain without leading www.
 */
export function toPostgresSourceExpr(
  referrerCol = 'website_event.referrer_domain',
  hostnameCol = 'website_event.hostname',
): string {
  const cleanRef = `lower(regexp_replace(coalesce(${referrerCol}, ''), '^www\\.', ''))`;
  const cleanHost = `lower(regexp_replace(coalesce(${hostnameCol}, ''), '^www\\.', ''))`;
  const ignoredChecks = IGNORED_REFERRER_DOMAINS.map(d => buildPostgresDomainMatch(cleanRef, d)).join(
    ' or ',
  );

  const groupCases = GROUPED_DOMAINS.map(group => {
    const matches = Array.isArray(group.match) ? group.match : [group.match];
    const cond = matches.map(m => buildPostgresDomainMatch(cleanRef, m)).join(' or ');
    return `when ${cond} then '${escapeSqlLiteral(group.domain)}'`;
  }).join('\n  ');

  return `case
  when ${cleanRef} = '' or (${cleanHost} != '' and ${cleanRef} = ${cleanHost}) or (${ignoredChecks}) then '${DIRECT_SOURCE}'
  ${groupCases}
  else ${cleanRef}
end`;
}

/**
 * ClickHouse equivalent of toPostgresSourceExpr.
 */
export function toClickHouseSourceExpr(
  referrerCol = 'referrer_domain',
  hostnameCol = 'hostname',
): string {
  const cleanRef = `lower(replaceRegexpOne(coalesce(${referrerCol}, ''), '^www\\\\.', ''))`;
  const cleanHost = `lower(replaceRegexpOne(coalesce(${hostnameCol}, ''), '^www\\\\.', ''))`;
  const ignoredChecks = IGNORED_REFERRER_DOMAINS.map(d =>
    buildClickHouseDomainMatch(cleanRef, d),
  ).join(' or ');

  const groupCases = GROUPED_DOMAINS.map(group => {
    const matches = Array.isArray(group.match) ? group.match : [group.match];
    const cond = matches.map(m => buildClickHouseDomainMatch(cleanRef, m)).join(' or ');
    return `when ${cond} then '${escapeSqlLiteral(group.domain)}'`;
  }).join('\n  ');

  return `case
  when ${cleanRef} = '' or (${cleanHost} != '' and ${cleanRef} = ${cleanHost}) or (${ignoredChecks}) then '${DIRECT_SOURCE}'
  ${groupCases}
  else ${cleanRef}
end`;
}
