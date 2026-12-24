import { describe, expect, test } from 'vitest';
import {
  getClickIdDomain,
  getInAppUserAgentDomain,
  getUtmSourceDomain,
  inferFallbackReferrerDomain,
  normalizeAndroidAppReferrer,
} from './attribution';

describe('getInAppUserAgentDomain', () => {
  test.each([
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Instagram 324.0.0.15.96 (iPhone15,3; iOS 17_4; en_US)',
      'instagram.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 [FBAN/FBIOS;FBAV/455.0.0.48.109;FBBV/575447114]',
      'facebook.com',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/123.0.6312.99 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/455.0.0.44.88;]',
      'facebook.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Barcelona 322.0.0.29.110',
      'threads.net',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Mobile Safari/537.36 musical_ly_34.1.2 JsSdk/1.0 BytedanceWebview/d8a21c6',
      'tiktok.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21D50 TikTok 33.9.0 Rv:339009',
      'tiktok.com',
    ],
    [
      'Mozilla/5.0 (Linux; Android 13; 2211133C) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/116.0.0.0 Mobile Safari/537.36 aweme_280900 JsSdk/1.0 BytedanceWebview/d8a21c6',
      'douyin.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1 Snapchat/12.80.0.40',
      'snapchat.com',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36 TwitterAndroid',
      'twitter.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Reddit/Version 2024.12.0',
      'reddit.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 [LinkedInApp]/9.29.1000',
      'linkedin.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Pinterest/12.11',
      'pinterest.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.47(0x18002f2c) NetType/WIFI Language/zh_CN',
      'weixin.qq.com',
    ],
    [
      'Mozilla/5.0 (Linux; Android 14; V2309A) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/116.0.0.0 Mobile Safari/537.36 V1_AND_SQ_9.0.15_5620_YYB_D QQ/9.0.15.14940',
      'qq.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Weibo (iPhone15,2__weibo__14.3.2__iphone__os17.4)',
      'weibo.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 discover/8.28.0 XiaoHongShu',
      'xiaohongshu.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 Line/14.4.0',
      'line.me',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 KAKAOTALK 10.6.0',
      'kakaotalk.com',
    ],
    [
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/21E219 GSA/310.0.618824055',
      'google.com',
    ],
  ])('detects in-app browser from UA -> %s', (ua, expected) => {
    expect(getInAppUserAgentDomain(ua)).toBe(expected);
  });

  test('does not misclassify standard desktop/mobile browsers', () => {
    expect(
      getInAppUserAgentDomain(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
      ),
    ).toBeUndefined();
    expect(
      getInAppUserAgentDomain(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      ),
    ).toBeUndefined();
    expect(
      getInAppUserAgentDomain(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Mobile Safari/537.36 MQQBrowser/14.0',
      ),
    ).toBeUndefined();
  });
});

describe('getUtmSourceDomain', () => {
  test('recognizes both AI assistants and social utm_source tags case-insensitively', () => {
    expect(getUtmSourceDomain('chatgpt.com')).toBe('chatgpt.com');
    expect(getUtmSourceDomain('Instagram')).toBe('instagram.com');
    expect(getUtmSourceDomain('IG')).toBe('instagram.com');
    expect(getUtmSourceDomain('Snapchat')).toBe('snapchat.com');
    expect(getUtmSourceDomain('snapchat')).toBe('snapchat.com');
    expect(getUtmSourceDomain('TikTok')).toBe('tiktok.com');
    expect(getUtmSourceDomain('x')).toBe('twitter.com');
    expect(getUtmSourceDomain('xiaohongshu')).toBe('xiaohongshu.com');
    expect(getUtmSourceDomain('newsletter')).toBeUndefined();
    expect(getUtmSourceDomain('email')).toBeUndefined();
  });
});

describe('getClickIdDomain', () => {
  test('recognizes social & search click IDs regardless of parameter casing', () => {
    expect(getClickIdDomain(new URLSearchParams('fbclid=IwAR0123'))).toBe('facebook.com');
    expect(getClickIdDomain(new URLSearchParams('igsh=MzRlODBiNWFlZA=='))).toBe('instagram.com');
    expect(getClickIdDomain(new URLSearchParams('ttclid=E_C_P_123'))).toBe('tiktok.com');
    expect(getClickIdDomain(new URLSearchParams('ScCid=snap123'))).toBe('snapchat.com');
    expect(getClickIdDomain(new URLSearchParams('rdt_cid=42'))).toBe('reddit.com');
    expect(getClickIdDomain(new URLSearchParams('gclid=abc'))).toBe('google.com');
    expect(getClickIdDomain(new URLSearchParams('fbclid='))).toBeUndefined();
  });
});

describe('normalizeAndroidAppReferrer', () => {
  test('normalizes known Android app package referrers and preserves regular domains', () => {
    expect(normalizeAndroidAppReferrer('com.instagram.android')).toBe('instagram.com');
    expect(normalizeAndroidAppReferrer('com.zhiliaoapp.musically')).toBe('tiktok.com');
    expect(normalizeAndroidAppReferrer('com.tencent.mm')).toBe('weixin.qq.com');
    expect(normalizeAndroidAppReferrer('com.openai.chatgpt')).toBe('chatgpt.com');
    expect(normalizeAndroidAppReferrer('news.ycombinator.com')).toBe('news.ycombinator.com');
  });
});

describe('inferFallbackReferrerDomain priority', () => {
  test('prefers explicit utm_source over UA and click IDs', () => {
    expect(
      inferFallbackReferrerDomain({
        utmSource: 'tiktok',
        userAgent: 'Mozilla/5.0 Instagram 324.0',
        searchParams: new URLSearchParams('fbclid=123'),
      }),
    ).toBe('tiktok.com');
  });

  test('prefers in-app UA over fbclid so Instagram traffic carrying fbclid stays instagram.com', () => {
    expect(
      inferFallbackReferrerDomain({
        utmSource: null,
        userAgent: 'Mozilla/5.0 Mobile/21E219 Instagram 324.0.0.15.96',
        searchParams: new URLSearchParams('fbclid=IwAR0123'),
      }),
    ).toBe('instagram.com');
  });

  test('falls back to click ID when user opens link in external Safari/Chrome', () => {
    expect(
      inferFallbackReferrerDomain({
        utmSource: null,
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Version/17.4 Mobile/15E148 Safari/604.1',
        searchParams: new URLSearchParams('fbclid=IwAR0123'),
      }),
    ).toBe('facebook.com');
  });
});
