import { describe, expect, test } from 'vitest';
import {
  BOT_SCREENS,
  getExcludeBotsClickHouseClause,
  getExcludeBotsPostgresClause,
  isAutomatedClient,
  isIgnoredReferrerDomain,
  isSuspectBotScreen,
  toClickHouseSourceExpr,
  toPostgresSourceExpr,
} from './bots';

describe('bots detection & filter helpers', () => {
  test('isAutomatedClient rejects headless, webdriver, empty UA, and 0x0 screens', () => {
    expect(isAutomatedClient('', '1920x1080')).toBe(true);
    expect(isAutomatedClient('Mozilla/5.0 HeadlessChrome/131.0.0.0', '1920x1080')).toBe(true);
    expect(isAutomatedClient('Mozilla/5.0 Playwright/1.48', '1920x1080')).toBe(true);
    expect(isAutomatedClient('Mozilla/5.0 Chrome/131.0.0.0', '0x0')).toBe(true);

    expect(
      isAutomatedClient(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        '1920x1080',
      ),
    ).toBe(false);
    // Allow residential proxy screens through ingestion so the dashboard toggle can inspect or filter them
    expect(
      isAutomatedClient(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
        '1280x1200',
      ),
    ).toBe(false);
  });

  test('isSuspectBotScreen flags known scraper screens and near-square viewports without flagging real monitors or iPad Pro portrait tablets', () => {
    for (const s of BOT_SCREENS) {
      expect(isSuspectBotScreen(s)).toBe(true);
    }
    expect(isSuspectBotScreen('1200x1113')).toBe(true);
    expect(isSuspectBotScreen('1381x1293')).toBe(true);

    // Real desktop/laptop/mobile screens and iPad Pro portrait resolutions must not be flagged
    for (const real of [
      '1920x1080',
      '2560x1440',
      '1536x864',
      '1440x900',
      '1470x956',
      '390x844',
      '384x832',
      '1920x1200',
      '1707x1067',
      '1024x1366',
      '1032x1376',
      '1112x1482',
    ]) {
      expect(isSuspectBotScreen(real)).toBe(false);
    }

    // Real iOS/iPadOS/tablet sessions are exempt from the near-square heuristic
    expect(isSuspectBotScreen('1100x1300', 'iOS', 'tablet')).toBe(false);
    expect(isSuspectBotScreen('1100x1300', 'iPadOS', 'desktop')).toBe(false);
    expect(isSuspectBotScreen('1100x1300', 'Android OS', 'tablet')).toBe(false);
    expect(isSuspectBotScreen('1100x1300', 'Linux', 'desktop')).toBe(true);
  });

  test('isIgnoredReferrerDomain catches Stripe checkout and OAuth redirects', () => {
    expect(isIgnoredReferrerDomain('checkout.stripe.com')).toBe(true);
    expect(isIgnoredReferrerDomain('accounts.google.com')).toBe(true);
    expect(isIgnoredReferrerDomain('google.com')).toBe(false);
    expect(isIgnoredReferrerDomain('chatgpt.com')).toBe(false);
  });

  test('SQL predicates include all known bot screens, near-square range, and iPad/tablet exemptions', () => {
    const pg = getExcludeBotsPostgresClause();
    const ch = getExcludeBotsClickHouseClause();
    for (const s of BOT_SCREENS) {
      expect(pg).toContain(`'${s}'`);
      expect(ch).toContain(`'${s}'`);
    }
    expect(pg).toContain('between 900 and 1500');
    expect(ch).toContain('between 900 and 1500');
    expect(pg).toContain("'1032x1376'");
    expect(pg).toContain("'1024x1366'");
    expect(pg).toContain("'ios', 'ipados'");
    expect(pg).toContain("'tablet'");
    expect(pg).toContain('not coalesce((');
    expect(pg).toContain("coalesce(session.screen, '') ~");
    expect(ch).toContain("'1032x1376'");
    expect(ch).toContain("'ios', 'ipados'");
    expect(ch).toContain("ifNull(website_event.screen, '')");
  });

  test('source domain expressions use exact/subdomain boundary matching so t.co never hijacks tencent.com or x.com never hijacks v2ex.com', () => {
    const pg = toPostgresSourceExpr();
    const ch = toClickHouseSourceExpr();
    expect(pg).not.toContain("ilike '%t.co%'");
    expect(pg).not.toContain("ilike '%x.com%'");
    expect(pg).toContain("= 't.co'");
    expect(pg).toContain("like '%.t.co'");
    expect(pg).toContain("= 'x.com'");
    expect(pg).toContain("like '%.x.com'");
    expect(ch).toContain("= 't.co'");
    expect(ch).toContain("endsWith(");
  });
});
