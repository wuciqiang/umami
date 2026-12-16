import { Button, Column, Icon, Row, Text, Tooltip, TooltipTrigger } from '@umami/react-zen';
import { useSpring, useTransform } from 'motion/react';
import { type KeyboardEvent, type ReactNode, useEffect } from 'react';
import { AnimatedDiv } from '@/components/common/AnimatedDiv';
import { Info } from '@/components/icons';
import { ChangeLabel } from '@/components/metrics/ChangeLabel';
import { formatNumber } from '@/lib/format';

export interface MetricCardProps {
  value: number;
  previousValue?: number;
  change?: number;
  label?: string;
  tooltip?: ReactNode;
  reverseColors?: boolean;
  formatValue?: (n: any) => string;
  showLabel?: boolean;
  showChange?: boolean;
  active?: boolean;
  onClick?: () => void;
}

export const MetricCard = ({
  value = 0,
  change = 0,
  label,
  tooltip,
  reverseColors = false,
  formatValue = formatNumber,
  showLabel = true,
  showChange = false,
  active = false,
  onClick,
}: MetricCardProps) => {
  const diff = value - change;
  const pct = diff !== 0 ? ((value - diff) / diff) * 100 : value !== 0 ? 100 : 0;
  const x = Number(value) || 0;
  const p = Number(pct) || 0;
  const xSpring = useSpring(0, { stiffness: 170, damping: 26 });
  const pctSpring = useSpring(0, { stiffness: 170, damping: 26 });
  const valueText = useTransform(xSpring, n => formatValue(n));
  const pctText = useTransform(pctSpring, n => `${Math.abs(~~n)}%`);

  useEffect(() => {
    xSpring.set(x);
  }, [x, xSpring]);

  useEffect(() => {
    pctSpring.set(p);
  }, [p, pctSpring]);

  const interactive = typeof onClick === 'function';

  const handleKeyDown = (e: KeyboardEvent) => {
    if (!interactive) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <Column
      justifyContent="center"
      paddingX="6"
      paddingY="4"
      borderRadius
      backgroundColor="surface"
      border
      gap="3"
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-pressed={interactive ? active : undefined}
      onClick={interactive ? onClick : undefined}
      onKeyDown={interactive ? handleKeyDown : undefined}
      style={{
        position: 'relative',
        overflow: 'hidden',
        cursor: interactive ? 'pointer' : undefined,
        borderColor: active ? 'rgba(38, 128, 235, 0.55)' : undefined,
        backgroundColor: active ? 'rgba(38, 128, 235, 0.045)' : undefined,
        transition: 'border-color 150ms ease, background-color 150ms ease',
        userSelect: interactive ? 'none' : undefined,
      }}
    >
      {interactive && active && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            height: '3px',
            backgroundColor: '#2680eb',
          }}
        />
      )}
      {showLabel && (
        <Row justifyContent="space-between" alignItems="flex-start">
          <Text
            weight="bold"
            wrap="nowrap"
            style={{
              color: active ? '#2680eb' : undefined,
              transition: 'color 150ms ease',
            }}
          >
            {label}
          </Text>
          {tooltip && (
            <TooltipTrigger delay={0}>
              <Button size="sm" variant="quiet" onClick={e => e.stopPropagation()}>
                <Icon size="sm">
                  <Info />
                </Icon>
              </Button>
              <Tooltip placement="top">{tooltip}</Tooltip>
            </TooltipTrigger>
          )}
        </Row>
      )}
      <Text
        size="4xl"
        weight="bold"
        wrap="nowrap"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        <AnimatedDiv title={value?.toString()}>{valueText}</AnimatedDiv>
      </Text>
      {showChange && (
        <ChangeLabel value={change} title={formatValue(change)} reverseColors={reverseColors}>
          <AnimatedDiv style={{ fontVariantNumeric: 'tabular-nums' }}>{pctText}</AnimatedDiv>
        </ChangeLabel>
      )}
    </Column>
  );
};
