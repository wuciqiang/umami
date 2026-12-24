import { getLlmUtmDomain } from '@/lib/url';

// Explicit social/community utm_source values used when links strip HTTP Referer
const SOCIAL_UTM_SOURCES: [RegExp, string][] = [
  [/^(instagram|ig)(\.com)?$/, 'instagram.com'],
  [/^(facebook|fb)(\.com)?$|^messenger(\.com)?$/, 'facebook.com'],
  [/^tiktok(\.com)?$/, 'tiktok.com'],
  [/^douyin(\.com)?$/, 'douyin.com'],
  [/^(snapchat|snap)(\.com)?$/, 'snapchat.com'],
  [/^(twitter|x)(\.com)?$|^t\.co$/, 'twitter.com'],
  [/^threads(\.net|\.com)?$/, 'threads.net'],
  [/^reddit(\.com)?$/, 'reddit.com'],
  [/^linkedin(\.com)?$/, 'linkedin.com'],
  [/^pinterest(\.com)?$/, 'pinterest.com'],
  [/^(youtube|yt)(\.com)?$|^youtu\.be$/, 'youtube.com'],
  [/^(bsky|bluesky)(\.app)?$/, 'bsky.app'],
  [/^(wechat|weixin)(\.qq\.com|\.com)?$/, 'weixin.qq.com'],
  [/^weibo(\.com|\.cn)?$/, 'weibo.com'],
  [/^(xiaohongshu|xhs|rednote)(\.com)?$/, 'xiaohongshu.com'],
  [/^(bilibili|bili)(\.com)?$/, 'bilibili.com'],
  [/^zhihu(\.com)?$/, 'zhihu.com'],
  [/^qq(\.com)?$/, 'qq.com'],
  [/^(telegram|tg)(\.org|\.me)?$|^t\.me$/, 't.me'],
  [/^whatsapp(\.com)?$|^wa\.me$/, 'whatsapp.com'],
  [/^discord(\.com|\.gg)?$/, 'discord.com'],
  [/^line(\.me)?$/, 'line.me'],
  [/^(kakaotalk|kakao)(\.com)?$/, 'kakaotalk.com'],
  [/^quora(\.com)?$/, 'quora.com'],
  [/^producthunt(\.com)?$/, 'producthunt.com'],
  [/^(hackernews|hn|news\.ycombinator\.com)$/, 'news.ycombinator.com'],
  [/^v2ex(\.com)?$/, 'v2ex.com'],
  [/^itch(\.io)?$/, 'itch.io'],
];

// In-app browser User-Agent signatures when apps strip document.referrer
// Order matters: more specific Meta/ByteDance/Tencent apps must come before generic ones.
const IN_APP_UA_PATTERNS: [RegExp, string][] = [
  [/\bInstagram\b/i, 'instagram.com'],
  [/\bBarcelona\b/i, 'threads.net'],
  [
    /\b(?:FBAN|FBAV|FB_IAB|FBIOS|FB4A|FBMD|FBSN|MessengerLiteForiOS|Orca-Android)\b/i,
    'facebook.com',
  ],
  [/\b(?:TikTok|musical_ly|Trill)\b/i, 'tiktok.com'],
  [/\baweme(?:_|\b)/i, 'douyin.com'],
  [/\b(?:BytedanceWebview|ByteLocale)\b/i, 'tiktok.com'],
  [/\bSnapchat\b/i, 'snapchat.com'],
  [/\bTwitter(?:Android| for iPhone| for iPad)?\b/i, 'twitter.com'],
  [/\bReddit\//i, 'reddit.com'],
  [/\bLinkedInApp\b/i, 'linkedin.com'],
  [/\bPinterest(?:\/|\s+(?:for|Android|iOS))/i, 'pinterest.com'],
  [/\bMicroMessenger\b/i, 'weixin.qq.com'],
  [/\bQQ\/[\d.]+/i, 'qq.com'],
  [/__weibo__|\bWeibo\b/i, 'weibo.com'],
  [/\b(?:XiaoHongShu|xhslink|RedNote)\b|\bdiscover\/[\d.]+.*\bxhs\b/i, 'xiaohongshu.com'],
  [/\bBiliApp\b/i, 'bilibili.com'],
  [/\b(?:ZhihuHybrid|osee2unifiedRelease)\b/i, 'zhihu.com'],
  [/\bLine\/[\d.]+/i, 'line.me'],
  [/\bKAKAOTALK\b/i, 'kakaotalk.com'],
  [/\bTelegram\b/i, 't.me'],
  [/\bWhatsApp\b/i, 'whatsapp.com'],
  [/\bDiscord\b/i, 'discord.com'],
  [/\bBluesky\b/i, 'bsky.app'],
  [/\bYouTube\b/i, 'youtube.com'],
  [/\bViber\b/i, 'viber.com'],
  [/\bFlipboard\b/i, 'flipboard.com'],
  [/\bSlack\/[\d.]+/i, 'slack.com'],
  [/\bGSA\/[\d.]+/i, 'google.com'],
  [/\bbaiduboxapp\b/i, 'baidu.com'],
  [/\bChatGPT\b/i, 'chatgpt.com'],
  [/\bClaude\b/i, 'claude.ai'],
  [/\bPerplexity\b/i, 'perplexity.ai'],
  [/\bDoubao\b/i, 'doubao.com'],
  [/\bYuanbao\b/i, 'yuanbao.tencent.com'],
  [/\bKimi\b/i, 'kimi.com'],
];

// Android Intent / Custom Tabs referrers (android-app://<package>/)
const ANDROID_APP_REFERRERS: Record<string, string> = {
  'com.instagram.android': 'instagram.com',
  'com.instagram.lite': 'instagram.com',
  'com.instagram.barcelona': 'threads.net',
  'com.facebook.katana': 'facebook.com',
  'com.facebook.orca': 'facebook.com',
  'com.facebook.lite': 'facebook.com',
  'com.facebook.mlite': 'facebook.com',
  'com.zhiliaoapp.musically': 'tiktok.com',
  'com.zhiliaoapp.musically.go': 'tiktok.com',
  'com.ss.android.ugc.trill': 'tiktok.com',
  'com.ss.android.ugc.aweme': 'douyin.com',
  'com.ss.android.ugc.aweme.lite': 'douyin.com',
  'com.snapchat.android': 'snapchat.com',
  'com.twitter.android': 'twitter.com',
  'com.twitter.android.lite': 'twitter.com',
  'com.reddit.frontpage': 'reddit.com',
  'com.linkedin.android': 'linkedin.com',
  'com.pinterest': 'pinterest.com',
  'com.tencent.mm': 'weixin.qq.com',
  'com.tencent.mobileqq': 'qq.com',
  'com.tencent.tim': 'qq.com',
  'com.sina.weibo': 'weibo.com',
  'com.weico.international': 'weibo.com',
  'com.xingin.xhs': 'xiaohongshu.com',
  'tv.danmaku.bili': 'bilibili.com',
  'com.bilibili.app.in': 'bilibili.com',
  'com.zhihu.android': 'zhihu.com',
  'org.telegram.messenger': 't.me',
  'org.telegram.messenger.web': 't.me',
  'org.thunderdog.challegram': 't.me',
  'com.whatsapp': 'whatsapp.com',
  'com.whatsapp.w4b': 'whatsapp.com',
  'com.discord': 'discord.com',
  'jp.naver.line.android': 'line.me',
  'com.kakao.talk': 'kakaotalk.com',
  'xyz.blueskyweb.app': 'bsky.app',
  'com.google.android.youtube': 'youtube.com',
  'com.google.android.googlequicksearchbox': 'google.com',
  'com.google.android.gm': 'gmail.com',
  'com.openai.chatgpt': 'chatgpt.com',
  'ai.perplexity.app.android': 'perplexity.ai',
  'com.anthropic.claude': 'claude.ai',
  'com.google.android.apps.bard': 'gemini.google.com',
  'com.slack': 'slack.com',
  'com.viber.voip': 'viber.com',
  'com.quora.android': 'quora.com',
  'com.baidu.searchbox': 'baidu.com',
};

// Click / share ID query parameters when users break out of in-app browsers into Safari/Chrome
const CLICK_ID_DOMAINS: [string, string][] = [
  ['igsh', 'instagram.com'],
  ['igshid', 'instagram.com'],
  ['fbclid', 'facebook.com'],
  ['ttclid', 'tiktok.com'],
  ['twclid', 'twitter.com'],
  ['rdt_cid', 'reddit.com'],
  ['li_fat_id', 'linkedin.com'],
  ['epik', 'pinterest.com'],
  ['sccid', 'snapchat.com'],
  ['sc_cid', 'snapchat.com'],
  ['scid', 'snapchat.com'],
  ['gclid', 'google.com'],
  ['gbraid', 'google.com'],
  ['wbraid', 'google.com'],
  ['msclkid', 'bing.com'],
];

export function normalizeAndroidAppReferrer(domain?: string | null): string | undefined {
  if (!domain) return undefined;
  const clean = domain.trim().toLowerCase().replace(/^www\./, '');
  return ANDROID_APP_REFERRERS[clean] || domain;
}

export function getUtmSourceDomain(utmSource?: string | null): string | undefined {
  if (!utmSource) return undefined;
  const llm = getLlmUtmDomain(utmSource);
  if (llm) return llm;

  const clean = utmSource
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '');

  return SOCIAL_UTM_SOURCES.find(([pattern]) => pattern.test(clean))?.[1];
}

export function getInAppUserAgentDomain(userAgent?: string | null): string | undefined {
  if (!userAgent) return undefined;
  return IN_APP_UA_PATTERNS.find(([pattern]) => pattern.test(userAgent))?.[1];
}

export function getClickIdDomain(searchParams?: URLSearchParams | null): string | undefined {
  if (!searchParams) return undefined;

  const lowerKeys = new Set<string>();
  for (const [key, value] of searchParams.entries()) {
    if (value) {
      lowerKeys.add(key.toLowerCase());
    }
  }

  for (const [param, domain] of CLICK_ID_DOMAINS) {
    if (lowerKeys.has(param)) {
      return domain;
    }
  }

  return undefined;
}

/**
 * Infers a canonical referrer domain when HTTP Referer is missing (e.g. social
 * in-app browsers, AI assistants, or stripped referrers with click IDs).
 *
 * Priority:
 * 1. Explicit utm_source (known AI assistants & social platforms)
 * 2. In-app browser User-Agent signature (more specific than fbclid when e.g. Instagram carries fbclid)
 * 3. Platform click/share ID query parameters
 */
export function inferFallbackReferrerDomain({
  utmSource,
  userAgent,
  searchParams,
}: {
  utmSource?: string | null;
  userAgent?: string | null;
  searchParams?: URLSearchParams | null;
}): string | undefined {
  return (
    getUtmSourceDomain(utmSource) ||
    getInAppUserAgentDomain(userAgent) ||
    getClickIdDomain(searchParams)
  );
}
