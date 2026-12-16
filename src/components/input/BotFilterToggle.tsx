'use client';
import { Button, Tooltip, TooltipTrigger } from '@umami/react-zen';
import { useLocale, useMessages, useNavigation } from '@/components/hooks';

export function BotFilterToggle() {
  const { router, query, updateParams } = useNavigation();
  const { t, labels } = useMessages();
  const { locale } = useLocale();
  const isFiltered = query.excludeBots !== 'false';
  const isZh = locale?.toLowerCase().startsWith('zh');

  const tooltipText = isFiltered
    ? isZh
      ? '已自动过滤已知代理爬虫与近方形无头屏幕（如 1280×1200），点击可切换查看含爬虫原始数据'
      : 'Known residential-proxy bots and near-square headless viewports (e.g. 1280x1200) are filtered out. Click to view raw traffic.'
    : isZh
      ? '当前包含代理爬虫原始流量，点击可开启自动过滤'
      : 'Showing raw traffic including suspected bots. Click to filter bots.';

  const handleToggle = () => {
    router.push(
      updateParams({
        excludeBots: isFiltered ? 'false' : undefined,
      }),
    );
  };

  return (
    <TooltipTrigger delay={200}>
      <Button
        variant="outline"
        onPress={handleToggle}
        aria-pressed={isFiltered}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          borderRadius: '9999px',
          borderColor: isFiltered ? 'rgba(38, 128, 235, 0.4)' : undefined,
          backgroundColor: isFiltered ? 'rgba(38, 128, 235, 0.08)' : undefined,
          color: isFiltered ? '#2680eb' : undefined,
          fontWeight: 600,
          whiteSpace: 'nowrap',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            backgroundColor: isFiltered ? '#16a34a' : '#9ca3af',
            flexShrink: 0,
          }}
        />
        <span>{isFiltered ? t(labels.filterBots) : t(labels.includeBots)}</span>
      </Button>
      <Tooltip placement="bottom">{tooltipText}</Tooltip>
    </TooltipTrigger>
  );
}
